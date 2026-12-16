<?php
// Correo a la tienda cuando Addi aprueba un crédito.
// Lo pide el servidor Node; antes de enviar, PHP confirma con la tienda (/api/addi/aviso),
// que solo entrega el resumen si Addi aprobó y aún no se avisó. Sin claves compartidas.
declare(strict_types=1);
require __DIR__ . '/mail.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function addi_mail_out(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') addi_mail_out(405, ['ok' => false]);
$in = json_decode((string) file_get_contents('php://input'), true);
$orderId = (string) ($in['orderId'] ?? '');
if (!preg_match('/^CS-\d{5}$/', $orderId)) addi_mail_out(400, ['ok' => false]);

$base = getenv('CORREO_TIENDA_URL') ?: 'https://worldtenniscali.com';
$ch = curl_init($base . '/api/addi/aviso');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
    CURLOPT_POSTFIELDS => json_encode(['orderId' => $orderId]),
]);
$body = curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);
$data = json_decode((string) $body, true);
if ($status !== 200 || !is_array($data['order'] ?? null)) addi_mail_out(403, ['ok' => false, 'error' => 'aviso no confirmado']);

$ok = notify_send_order_email($orderId, $data['order'], 'addi', ['approvedAmount' => (float) ($data['approvedAmount'] ?? 0)]);
addi_mail_out($ok ? 200 : 500, ['ok' => $ok]);
