<?php
// Aviso por correo de cada pedido nuevo.
// La tienda envía solo el número del pedido y el token de sesión de Firebase del comprador;
// este archivo lee el pedido directamente de Firestore (con los permisos del comprador),
// así nadie puede inventar pedidos ni usarlo para enviar correos falsos.
declare(strict_types=1);

const NOTIFY_TO = 'worldtenniscolombia@gmail.com';
const NOTIFY_FROM = 'pedidos@worldtenniscali.com';
const NOTIFY_FROM_NAME = 'WORLDTENNISCALI Pedidos';
const NOTIFY_PROJECT = 'worldtenniscali-551d9';
const NOTIFY_STORE_URL = 'https://worldtenniscali.com';
const NOTIFY_MAX_AGE_MS = 6 * 3600 * 1000; // solo pedidos creados en las últimas 6 horas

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
if (!preg_match('/^[A-Za-z0-9_-]{1,128}$/', $orderId)) notify_out(400, ['ok' => false, 'error' => 'pedido inválido']);

$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
if (function_exists('getallheaders') && $auth === '') {
    foreach (getallheaders() as $k => $v) if (strcasecmp($k, 'Authorization') === 0) $auth = $v;
}
if (!preg_match('/^Bearer\s+([A-Za-z0-9._-]{20,4096})$/', trim($auth), $m)) notify_out(401, ['ok' => false]);
$idToken = $m[1];

// Un solo correo por pedido
$flag = __DIR__ . '/data/sent-' . $orderId . '.flag';
if (is_file($flag)) notify_out(200, ['ok' => true, 'duplicate' => true]);

function notify_val(array $v)
{
    if (array_key_exists('stringValue', $v)) return $v['stringValue'];
    if (array_key_exists('integerValue', $v)) return (int) $v['integerValue'];
    if (array_key_exists('doubleValue', $v)) return (float) $v['doubleValue'];
    if (array_key_exists('booleanValue', $v)) return (bool) $v['booleanValue'];
    if (array_key_exists('mapValue', $v)) {
        $o = [];
        foreach (($v['mapValue']['fields'] ?? []) as $k => $x) $o[$k] = notify_val($x);
        return $o;
    }
    if (array_key_exists('arrayValue', $v)) return array_map('notify_val', $v['arrayValue']['values'] ?? []);
    return null;
}

$ch = curl_init('https://firestore.googleapis.com/v1/projects/' . NOTIFY_PROJECT . '/databases/(default)/documents/orders/' . $orderId);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $idToken],
]);
$body = curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);
if ($body === false || $status !== 200) notify_out(403, ['ok' => false, 'error' => 'pedido no accesible']);
$doc = json_decode((string) $body, true);
$o = [];
foreach (($doc['fields'] ?? []) as $k => $v) $o[$k] = notify_val($v);

$createdTs = (int) ($o['createdTs'] ?? 0);
$nowMs = (int) round(microtime(true) * 1000);
if ($createdTs <= 0 || $nowMs - $createdTs > NOTIFY_MAX_AGE_MS) notify_out(200, ['ok' => true, 'skipped' => 'antiguo']);

// Reserva el envío de forma atómica (evita correos dobles si llegan dos avisos a la vez)
$fh = @fopen($flag, 'x');
if ($fh === false) notify_out(200, ['ok' => true, 'duplicate' => true]);
fwrite($fh, (string) time());
fclose($fh);

$e = static fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
$money = static fn($n) => '$' . number_format((float) $n, 0, ',', '.');
$payLabels = [
    'transferencia' => 'Transferencia / Nequi', 'efecty' => 'Efecty / Supergiros', 'contraentrega' => 'Contraentrega',
    'addi' => 'Addi (cuotas)', 'nequi-pse' => 'Nequi / PSE', 'card' => 'Tarjeta',
];
$deliveryLabels = [
    'cali-same-day' => 'Cali mismo día', 'national-express' => 'Envío nacional', 'granada-pickup' => 'Retiro en tienda',
];
$pay = $payLabels[$o['paymentMethod'] ?? ''] ?? ($o['paymentMethod'] ?? '');
$delivery = $deliveryLabels[$o['deliveryMethod'] ?? ''] ?? ($o['deliveryMethod'] ?? '');
$phoneDigits = preg_replace('/\D/', '', (string) ($o['phone'] ?? ''));
if (strlen($phoneDigits) === 10) $phoneDigits = '57' . $phoneDigits;
$when = (new DateTime('@' . intdiv($createdTs, 1000)))->setTimezone(new DateTimeZone('America/Bogota'))->format('d/m/Y h:i a');

$rows = '';
$units = 0;
foreach ((array) ($o['items'] ?? []) as $it) {
    if (!is_array($it)) continue;
    $qty = (int) ($it['quantity'] ?? 1);
    $units += $qty;
    $img = (string) ($it['image'] ?? '');
    if ($img !== '' && !preg_match('#^https?://#i', $img)) $img = NOTIFY_STORE_URL . '/' . ltrim($img, '/');
    $rows .= '<tr>'
        . '<td style="padding:8px;border-bottom:1px solid #eee;width:64px">'
        . ($img !== '' ? '<img src="' . $e($img) . '" width="56" height="56" style="object-fit:cover;border-radius:6px" alt="">' : '')
        . '</td>'
        . '<td style="padding:8px;border-bottom:1px solid #eee"><strong>' . $e($it['name'] ?? '') . '</strong><br>'
        . '<span style="color:#666">' . $e($it['brand'] ?? '') . ' · Talla ' . $e($it['size'] ?? '') . ' · Cant. ' . $qty . '</span></td>'
        . '<td style="padding:8px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">'
        . $money(((float) ($it['unitPriceCop'] ?? 0)) * $qty) . '</td></tr>';
}

$line = static fn($label, $value) => '<tr><td style="padding:4px 0;color:#666">' . $label . '</td><td style="padding:4px 0;text-align:right">' . $value . '</td></tr>';
$totals = $line('Subtotal', $money($o['subtotalCop'] ?? 0))
    . (((int) ($o['discountCop'] ?? 0)) > 0 ? $line('Descuento', '-' . $money($o['discountCop'])) : '')
    . $line('Envío', ((int) ($o['shippingCop'] ?? 0)) > 0 ? $money($o['shippingCop']) : 'Gratis')
    . '<tr><td style="padding:8px 0;font-weight:bold;border-top:1px solid #000">TOTAL</td><td style="padding:8px 0;text-align:right;font-weight:bold;border-top:1px solid #000">' . $money($o['totalCop'] ?? 0) . '</td></tr>';

$html = '<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#111">'
    . '<div style="max-width:600px;margin:0 auto;background:#fff">'
    . '<div style="background:#0f6b3f;color:#fff;padding:18px 20px"><div style="font-size:12px;letter-spacing:1px">WORLDTENNISCALI</div>'
    . '<div style="font-size:20px;font-weight:bold;margin-top:4px">Nuevo pedido #' . $e($orderId) . '</div>'
    . '<div style="font-size:13px;opacity:.9">' . $e($when) . ' · ' . $units . ($units === 1 ? ' par' : ' pares') . ' · ' . $money($o['totalCop'] ?? 0) . '</div></div>'
    . '<div style="padding:20px">'
    . '<h3 style="margin:0 0 8px;font-size:14px;text-transform:uppercase">Cliente</h3>'
    . '<p style="margin:0 0 16px;line-height:1.6">'
    . '<strong>' . $e($o['customerName'] ?? '') . '</strong><br>'
    . 'Tel: ' . $e($o['phone'] ?? '') . ($phoneDigits !== '' ? ' · <a href="https://wa.me/' . $e($phoneDigits) . '">WhatsApp</a>' : '') . '<br>'
    . 'Correo: ' . $e($o['email'] ?? '') . '</p>'
    . '<h3 style="margin:0 0 8px;font-size:14px;text-transform:uppercase">Envío</h3>'
    . '<p style="margin:0 0 16px;line-height:1.6">' . $e($delivery) . '<br>'
    . $e($o['address'] ?? '') . '<br>' . $e($o['city'] ?? '') . '</p>'
    . '<h3 style="margin:0 0 8px;font-size:14px;text-transform:uppercase">Pago</h3>'
    . '<p style="margin:0 0 16px">' . $e($pay) . ' · Estado: <strong>' . $e($o['status'] ?? '') . '</strong></p>'
    . '<h3 style="margin:0 0 8px;font-size:14px;text-transform:uppercase">Productos</h3>'
    . '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px">' . $rows . '</table>'
    . '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;margin-top:12px">' . $totals . '</table>'
    . '<p style="margin:24px 0 0;text-align:center"><a href="' . NOTIFY_STORE_URL . '" style="background:#000;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block;font-weight:bold">Abrir panel de administración</a></p>'
    . '</div></div></body></html>';

$text = "Nuevo pedido #$orderId ($when)\n"
    . 'Cliente: ' . ($o['customerName'] ?? '') . ' · Tel ' . ($o['phone'] ?? '') . ' · ' . ($o['email'] ?? '') . "\n"
    . 'Envío: ' . $delivery . ' · ' . ($o['address'] ?? '') . ', ' . ($o['city'] ?? '') . "\n"
    . 'Pago: ' . $pay . ' · Total: ' . $money($o['totalCop'] ?? 0) . "\n";

$clean = static fn($s) => trim(preg_replace('/[\r\n]+/', ' ', (string) $s));
$subject = 'Nuevo pedido #' . $orderId . ' · ' . $money($o['totalCop'] ?? 0) . ' · ' . mb_substr($clean($o['customerName'] ?? ''), 0, 60);
$boundary = 'wtc' . bin2hex(random_bytes(8));
$headers = [
    'MIME-Version: 1.0',
    'From: ' . NOTIFY_FROM_NAME . ' <' . NOTIFY_FROM . '>',
    'Content-Type: multipart/alternative; boundary="' . $boundary . '"',
];
$customerEmail = filter_var($clean($o['email'] ?? ''), FILTER_VALIDATE_EMAIL);
if ($customerEmail) $headers[] = 'Reply-To: ' . $customerEmail;

$message = "--$boundary\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
    . chunk_split(base64_encode($text))
    . "--$boundary\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
    . chunk_split(base64_encode($html))
    . "--$boundary--";

$sent = mail(NOTIFY_TO, '=?UTF-8?B?' . base64_encode($subject) . '?=', $message, implode("\r\n", $headers), '-f' . NOTIFY_FROM);
if (!$sent) {
    @unlink($flag); // permite reintentar
    notify_out(500, ['ok' => false, 'error' => 'no se pudo enviar']);
}
notify_out(200, ['ok' => true]);
