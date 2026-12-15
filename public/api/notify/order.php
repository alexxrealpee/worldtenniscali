<?php
// Aviso por correo cuando el cliente sube el comprobante de pago.
// La tienda envía solo el número del pedido y el token de sesión de Firebase del comprador;
// este archivo pide el pedido al servidor de la tienda (MySQL) con la sesión del comprador,
// así nadie puede inventar pedidos ni usarlo para enviar correos falsos.
// (Los pedidos con Addi se avisan desde addi/callback.php cuando Addi aprueba el crédito.)
declare(strict_types=1);
require __DIR__ . '/mail.php';

const NOTIFY_MAX_AGE_MS = 6 * 3600 * 1000; // el comprobante debe haberse subido en las últimas 6 horas

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function notify_out(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') notify_out(405, ['ok' => false]);

$input = json_decode((string) file_get_contents('php://input'), true);
$orderId = is_array($input) ? (string) ($input['orderId'] ?? '') : '';
$reason = is_array($input) ? (string) ($input['reason'] ?? '') : '';
if (!preg_match('/^[A-Za-z0-9_-]{1,128}$/', $orderId)) notify_out(400, ['ok' => false, 'error' => 'pedido inválido']);
// Solo se avisa con comprobante (los pedidos sin pagar no generan correo)
if ($reason !== 'comprobante') notify_out(200, ['ok' => true, 'skipped' => 'sin comprobante']);

$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
if (function_exists('getallheaders') && $auth === '') {
    foreach (getallheaders() as $k => $v) if (strcasecmp($k, 'Authorization') === 0) $auth = $v;
}
if (!preg_match('/^Bearer\s+([A-Za-z0-9._-]{20,4096})$/', trim($auth), $m)) notify_out(401, ['ok' => false]);
$idToken = $m[1];

// El pedido se lee del servidor de la tienda (MySQL) con la sesión del comprador:
// solo responde si el pedido es suyo.
$ch = curl_init('https://worldtenniscali.com/api/pedidos/' . $orderId);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $idToken, 'Accept: application/json'],
]);
$body = curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);
if ($body === false || $status !== 200) notify_out(403, ['ok' => false, 'error' => 'pedido no accesible']);
$o = json_decode((string) $body, true)['order'] ?? null;
if (!is_array($o)) notify_out(403, ['ok' => false, 'error' => 'pedido no accesible']);

// El pedido debe tener comprobante, subido hace poco
$proofUrl = (string) ($o['paymentProofUrl'] ?? '');
$proofAt = strtotime((string) ($o['paymentProofAt'] ?? '')) ?: 0;
if ($proofUrl === '' || $proofAt <= 0) notify_out(200, ['ok' => true, 'skipped' => 'sin comprobante']);
if ((time() - $proofAt) * 1000 > NOTIFY_MAX_AGE_MS) notify_out(200, ['ok' => true, 'skipped' => 'antiguo']);

// Un solo correo por pedido (si el cliente cambia la foto, no se repite)
if (!notify_claim($orderId, 'comprobante')) notify_out(200, ['ok' => true, 'duplicate' => true]);
if (!notify_send_order_email($orderId, $o, 'comprobante')) {
    notify_release($orderId, 'comprobante'); // permite reintentar
    notify_out(500, ['ok' => false, 'error' => 'no se pudo enviar']);
}
notify_out(200, ['ok' => true]);
