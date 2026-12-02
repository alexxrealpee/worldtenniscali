<?php
// Correo de aviso a la tienda. Se usa cuando:
//  - el cliente sube el comprobante de pago (notify/order.php)
//  - Addi aprueba el crédito (addi/callback.php)
declare(strict_types=1);

const NOTIFY_TO = 'worldtenniscolombia@gmail.com';
const NOTIFY_FROM = 'pedidos@worldtenniscali.com';
const NOTIFY_FROM_NAME = 'WORLDTENNISCALI Pedidos';
const NOTIFY_STORE_URL = 'https://worldtenniscali.com';
const NOTIFY_DATA_DIR = __DIR__ . '/data';

/** Reserva el envío una sola vez por pedido y motivo. Devuelve false si ya se envió. */
function notify_claim(string $orderId, string $reason): bool
{
    if (!is_dir(NOTIFY_DATA_DIR)) @mkdir(NOTIFY_DATA_DIR, 0750, true);
    $flag = NOTIFY_DATA_DIR . '/sent-' . preg_replace('/[^A-Za-z0-9_-]/', '', $orderId) . '-' . $reason . '.flag';
    $fh = @fopen($flag, 'x');
    if ($fh === false) return false;
    fwrite($fh, (string) time());
    fclose($fh);
    return true;
}

function notify_release(string $orderId, string $reason): void
{
    @unlink(NOTIFY_DATA_DIR . '/sent-' . preg_replace('/[^A-Za-z0-9_-]/', '', $orderId) . '-' . $reason . '.flag');
}

/**
 * Envía el correo del pedido.
 * $o: datos del pedido (customerName, phone, email, address, city, deliveryMethod, paymentMethod,
 *     items[{name, brand, size, quantity, unitPriceCop, image}], subtotalCop, discountCop, shippingCop,
 *     totalCop, status, createdTs, paymentProofUrl)
 * $reason: 'comprobante' | 'addi'
 */
function notify_send_order_email(string $orderId, array $o, string $reason, array $extra = []): bool
{
    $e = static fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
    $money = static fn($n) => '$' . number_format((float) $n, 0, ',', '.');
    $clean = static fn($s) => trim(preg_replace('/[\r\n]+/', ' ', (string) $s));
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
    $ts = (int) ($o['createdTs'] ?? 0);
    $when = (new DateTime('@' . ($ts > 0 ? intdiv($ts, 1000) : time())))
        ->setTimezone(new DateTimeZone('America/Bogota'))->format('d/m/Y h:i a');

    $isAddi = $reason === 'addi';
    $headline = $isAddi ? 'Addi aprobó el pedido' : 'Comprobante de pago recibido';
    $banner = $isAddi
        ? 'Addi aprobó el crédito' . (!empty($extra['approvedAmount']) ? ' por ' . $money($extra['approvedAmount']) : '')
            . '. Confírmalo en el portal de Addi antes de despachar.'
        : 'El cliente subió el comprobante. Verifica el pago en tu cuenta antes de despachar.';

    $rows = '';
    $units = 0;
    foreach ((array) ($o['items'] ?? []) as $it) {
        if (!is_array($it)) continue;
        $qty = max(1, (int) ($it['quantity'] ?? 1));
        $units += $qty;
        $img = (string) ($it['image'] ?? '');
        if ($img !== '' && !preg_match('#^https?://#i', $img)) $img = NOTIFY_STORE_URL . '/' . ltrim($img, '/');
        $meta = trim(implode(' · ', array_filter([
            $it['brand'] ?? '',
            !empty($it['size']) ? 'Talla ' . $it['size'] : '',
            'Cant. ' . $qty,
        ])));
        $rows .= '<tr>'
            . '<td style="padding:8px;border-bottom:1px solid #eee;width:64px">'
            . ($img !== '' ? '<img src="' . $e($img) . '" width="56" height="56" style="object-fit:cover;border-radius:6px" alt="">' : '')
            . '</td>'
            . '<td style="padding:8px;border-bottom:1px solid #eee"><strong>' . $e($it['name'] ?? '') . '</strong><br>'
            . '<span style="color:#666">' . $e($meta) . '</span></td>'
            . '<td style="padding:8px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">'
            . $money(((float) ($it['unitPriceCop'] ?? 0)) * $qty) . '</td></tr>';
    }

    $line = static fn($label, $value) => '<tr><td style="padding:4px 0;color:#666">' . $label . '</td><td style="padding:4px 0;text-align:right">' . $value . '</td></tr>';
    $totals = (isset($o['subtotalCop']) ? $line('Subtotal', $money($o['subtotalCop'])) : '')
        . (((int) ($o['discountCop'] ?? 0)) > 0 ? $line('Descuento', '-' . $money($o['discountCop'])) : '')
        . (isset($o['shippingCop']) ? $line('Envío', ((int) $o['shippingCop']) > 0 ? $money($o['shippingCop']) : 'Gratis') : '')
        . '<tr><td style="padding:8px 0;font-weight:bold;border-top:1px solid #000">TOTAL</td><td style="padding:8px 0;text-align:right;font-weight:bold;border-top:1px solid #000">' . $money($o['totalCop'] ?? 0) . '</td></tr>';

    $proof = '';
    $proofUrl = (string) ($o['paymentProofUrl'] ?? '');
    if (!$isAddi && preg_match('#^https://firebasestorage\.googleapis\.com/#', $proofUrl)) {
        $proof = '<h3 style="margin:0 0 8px;font-size:14px;text-transform:uppercase">Comprobante</h3>'
            . '<p style="margin:0 0 16px"><a href="' . $e($proofUrl) . '"><img src="' . $e($proofUrl) . '" alt="Comprobante" style="max-width:100%;max-height:420px;border:1px solid #ddd;border-radius:8px"></a><br>'
            . '<a href="' . $e($proofUrl) . '">Ver comprobante en tamaño completo</a></p>';
    }

    $html = '<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#111">'
        . '<div style="max-width:600px;margin:0 auto;background:#fff">'
        . '<div style="background:#0f6b3f;color:#fff;padding:18px 20px"><div style="font-size:12px;letter-spacing:1px">WORLDTENNISCALI</div>'
        . '<div style="font-size:20px;font-weight:bold;margin-top:4px">' . $e($headline) . ' · #' . $e($orderId) . '</div>'
        . '<div style="font-size:13px;opacity:.9">' . $e($when) . ' · ' . $units . ($units === 1 ? ' par' : ' pares') . ' · ' . $money($o['totalCop'] ?? 0) . '</div></div>'
        . '<div style="padding:12px 20px;background:#fff8e1;color:#5d4200;font-size:13px">' . $e($banner) . '</div>'
        . '<div style="padding:20px">'
        . '<h3 style="margin:0 0 8px;font-size:14px;text-transform:uppercase">Cliente</h3>'
        . '<p style="margin:0 0 16px;line-height:1.6"><strong>' . $e($o['customerName'] ?? '') . '</strong><br>'
        . 'Tel: ' . $e($o['phone'] ?? '') . ($phoneDigits !== '' ? ' · <a href="https://wa.me/' . $e($phoneDigits) . '">WhatsApp</a>' : '') . '<br>'
        . 'Correo: ' . $e($o['email'] ?? '') . '</p>'
        . '<h3 style="margin:0 0 8px;font-size:14px;text-transform:uppercase">Envío</h3>'
        . '<p style="margin:0 0 16px;line-height:1.6">' . ($delivery !== '' ? $e($delivery) . '<br>' : '')
        . $e($o['address'] ?? '') . '<br>' . $e($o['city'] ?? '') . '</p>'
        . '<h3 style="margin:0 0 8px;font-size:14px;text-transform:uppercase">Pago</h3>'
        . '<p style="margin:0 0 16px">' . $e($pay) . ($isAddi ? ' · <strong>Aprobado por Addi</strong>' : '') . '</p>'
        . $proof
        . '<h3 style="margin:0 0 8px;font-size:14px;text-transform:uppercase">Productos</h3>'
        . '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px">' . $rows . '</table>'
        . '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;margin-top:12px">' . $totals . '</table>'
        . '<p style="margin:24px 0 0;text-align:center"><a href="' . NOTIFY_STORE_URL . '/#admin/pedidos" style="background:#000;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block;font-weight:bold">Abrir pedidos en el panel</a></p>'
        . '</div></div></body></html>';

    $text = "$headline · Pedido #$orderId ($when)\n"
        . 'Cliente: ' . ($o['customerName'] ?? '') . ' · Tel ' . ($o['phone'] ?? '') . ' · ' . ($o['email'] ?? '') . "\n"
        . 'Envío: ' . $delivery . ' · ' . ($o['address'] ?? '') . ', ' . ($o['city'] ?? '') . "\n"
        . 'Pago: ' . $pay . ' · Total: ' . $money($o['totalCop'] ?? 0) . "\n"
        . ($proofUrl !== '' && !$isAddi ? "Comprobante: $proofUrl\n" : '');

    $subject = ($isAddi ? '✅ Addi aprobado' : '🧾 Comprobante recibido') . ' · Pedido #' . $orderId . ' · '
        . $money($o['totalCop'] ?? 0) . ' · ' . mb_substr($clean($o['customerName'] ?? ''), 0, 60);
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

    return mail(NOTIFY_TO, '=?UTF-8?B?' . base64_encode($subject) . '?=', $message, implode("\r\n", $headers), '-f' . NOTIFY_FROM);
}
