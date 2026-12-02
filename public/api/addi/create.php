<?php
// Crea la solicitud de crédito en Addi y devuelve la URL a la que se envía al cliente.
declare(strict_types=1);
require __DIR__ . '/lib.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') addi_json(['error' => 'Método no permitido'], 405);

$in = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($in)) addi_json(['error' => 'Solicitud inválida'], 400);

$orderId = (string) ($in['orderId'] ?? '');
if (!preg_match('/^CS-\d{5}$/', $orderId)) addi_json(['error' => 'Pedido inválido'], 400);

$c = is_array($in['client'] ?? null) ? $in['client'] : [];
$idNumber = preg_replace('/\D/', '', (string) ($c['idNumber'] ?? ''));
$cellphone = preg_replace('/\D/', '', (string) ($c['cellphone'] ?? ''));
$email = trim((string) ($c['email'] ?? ''));
$firstName = trim((string) ($c['firstName'] ?? ''));
$lastName = trim((string) ($c['lastName'] ?? ''));
$address = trim((string) ($c['address'] ?? ''));
$city = trim((string) ($c['city'] ?? ''));
if (strlen($idNumber) < 5 || strlen($idNumber) > 15) addi_json(['error' => 'Cédula inválida'], 400);
if (strlen($cellphone) < 10) addi_json(['error' => 'Celular inválido'], 400);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) addi_json(['error' => 'Correo inválido'], 400);
if ($firstName === '' || $address === '' || $city === '') addi_json(['error' => 'Faltan datos del cliente'], 400);
if ($lastName === '') $lastName = $firstName;
if (strlen($cellphone) > 10 && str_starts_with($cellphone, '57')) $cellphone = substr($cellphone, -10);

try {
    $catalog = addi_catalog();
    $items = [];
    $summaryItems = []; // para el correo de aviso cuando Addi apruebe
    $total = 0;
    foreach ((array) ($in['items'] ?? []) as $it) {
        $id = (string) ($it['id'] ?? '');
        $qty = max(1, min(10, (int) ($it['quantity'] ?? 1)));
        if (!isset($catalog[$id])) addi_json(['error' => 'Un producto del pedido ya no está disponible.'], 409);
        $p = $catalog[$id];
        if ($p['priceCop'] <= 0) addi_json(['error' => 'Producto sin precio'], 409);
        $total += $p['priceCop'] * $qty;
        $items[] = [
            'sku' => mb_substr((string) $p['sku'], 0, 60),
            'name' => mb_substr($p['name'] . (isset($it['size']) ? ' · ' . $it['size'] : ''), 0, 120),
            'quantity' => (string) $qty,
            'unitPrice' => addi_money($p['priceCop']),
            'tax' => '0.0',
            'pictureUrl' => (string) $p['image'],
            'category' => 'sneakers',
            'brand' => (string) $p['brand'],
        ];
        $summaryItems[] = [
            'name' => (string) $p['name'],
            'brand' => (string) $p['brand'],
            'size' => mb_substr((string) ($it['size'] ?? ''), 0, 20),
            'quantity' => $qty,
            'unitPriceCop' => (int) $p['priceCop'],
            'image' => (string) $p['image'],
        ];
    }
    if (!$items) addi_json(['error' => 'El pedido está vacío'], 400);

    $cfg = addi_config();
    $store = rtrim((string) $cfg['store_url'], '/');
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $callbackUrl = $scheme . '://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['SCRIPT_NAME']) . '/callback.php';
    // Addi exige un orderId único por intento: CS-12345-<marca de tiempo>
    $addiOrderId = $orderId . '-' . base_convert((string) time(), 10, 36);
    $addr = ['lineOne' => mb_substr($address, 0, 120), 'city' => mb_substr($city, 0, 60), 'country' => 'CO'];

    $payload = [
        'orderId' => $addiOrderId,
        'totalAmount' => addi_money($total),
        'shippingAmount' => '0.0',
        'totalTaxesAmount' => '0.0',
        'currency' => 'COP',
        'items' => $items,
        'client' => [
            'idType' => 'CC',
            'idNumber' => $idNumber,
            'firstName' => mb_substr($firstName, 0, 60),
            'lastName' => mb_substr($lastName, 0, 60),
            'email' => $email,
            'cellphone' => $cellphone,
            'cellphoneCountryCode' => '+57',
            'address' => $addr,
        ],
        'shippingAddress' => $addr,
        'billingAddress' => $addr,
        'allyUrlRedirection' => [
            'logoUrl' => (string) $cfg['logo_url'],
            'callbackUrl' => $callbackUrl,
            'redirectionUrl' => $store . '/?addi=' . rawurlencode($orderId),
        ],
    ];

    $token = addi_token();
    $apiUrl = addi_is_production() ? 'https://api.addi.com/v1/online-applications' : 'https://api.addi-staging.com/v1/online-applications';
    [$status, $headers, $body] = addi_http('POST', $apiUrl, [
        'Content-Type: application/json',
        'Authorization: Bearer ' . $token,
    ], json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

    $location = $headers['location'] ?? '';
    if (!in_array($status, [301, 302, 303, 307], true) || $location === '') {
        $detail = json_decode($body, true);
        addi_json([
            'error' => 'Addi no pudo crear la solicitud.',
            'addiStatus' => $status,
            'addiMessage' => is_array($detail) ? ($detail['message'] ?? null) : null,
        ], 502);
    }

    addi_write_order($orderId, [
        'orderId' => $orderId,
        'addiOrderId' => $addiOrderId,
        'status' => 'CREATED',
        'totalAmount' => $total,
        'createdAt' => time(),
        'updatedAt' => time(),
        // Resumen para el correo a la tienda (se envía solo si Addi aprueba)
        'summary' => [
            'customerName' => trim($firstName . ' ' . ($lastName !== $firstName ? $lastName : '')),
            'phone' => $cellphone,
            'email' => $email,
            'address' => $address,
            'city' => $city,
            'paymentMethod' => 'addi',
            'items' => $summaryItems,
            'subtotalCop' => $total,
            'shippingCop' => 0,
            'totalCop' => $total,
            'createdTs' => time() * 1000,
        ],
    ]);
    addi_json(['redirectUrl' => $location, 'totalAmount' => $total]);
} catch (Throwable $e) {
    addi_json(['error' => $e->getMessage()], 502);
}
