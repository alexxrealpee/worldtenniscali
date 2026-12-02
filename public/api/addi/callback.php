<?php
// Addi notifica aquí el resultado del crédito (APPROVED, REJECTED, DECLINED, ABANDONED, ...).
declare(strict_types=1);
require __DIR__ . '/lib.php';

$cfg = addi_config();
$user = (string) ($cfg['notify_user'] ?? '');
$pass = (string) ($cfg['notify_pass'] ?? '');
if ($user !== '') {
    $givenUser = $_SERVER['PHP_AUTH_USER'] ?? '';
    $givenPass = $_SERVER['PHP_AUTH_PW'] ?? '';
    if ($givenUser === '' && !empty($_SERVER['HTTP_AUTHORIZATION']) && stripos($_SERVER['HTTP_AUTHORIZATION'], 'basic ') === 0) {
        [$givenUser, $givenPass] = array_pad(explode(':', (string) base64_decode(substr($_SERVER['HTTP_AUTHORIZATION'], 6)), 2), 2, '');
    }
    if (!hash_equals($user, (string) $givenUser) || !hash_equals($pass, (string) $givenPass)) {
        header('WWW-Authenticate: Basic realm="addi"');
        addi_json(['error' => 'No autorizado'], 401);
    }
}

$raw = (string) file_get_contents('php://input');
$data = json_decode($raw, true);
if (!is_array($data) || empty($data['orderId'])) addi_json(['error' => 'Solicitud inválida'], 400);

// orderId de Addi = CS-12345-xxxx → pedido de la tienda CS-12345
if (!preg_match('/^(CS-\d{5})/', (string) $data['orderId'], $m)) addi_json(['error' => 'Pedido desconocido'], 400);
$orderId = $m[1];

$prev = addi_read_order($orderId) ?? ['orderId' => $orderId];
// Solo se acepta el aviso de la última solicitud que creó la tienda para este pedido
if (!empty($prev['addiOrderId']) && $prev['addiOrderId'] !== (string) $data['orderId']) {
    http_response_code(200);
    header('Content-Type: application/json; charset=utf-8');
    echo $raw;
    exit;
}
$newStatus = strtoupper((string) ($data['status'] ?? 'UNKNOWN'));
$record = array_merge($prev, [
    'addiOrderId' => (string) $data['orderId'],
    'applicationId' => (string) ($data['applicationId'] ?? ''),
    'status' => $newStatus,
    'approvedAmount' => (string) ($data['approvedAmount'] ?? '0'),
    'statusTimestamp' => (string) ($data['statusTimestamp'] ?? ''),
    'updatedAt' => time(),
]);
addi_write_order($orderId, $record);

// Correo a la tienda solo cuando Addi aprueba el crédito de una solicitud creada desde la tienda
if ($newStatus === 'APPROVED' && !empty($prev['summary']) && is_array($prev['summary'])
    && ($prev['addiOrderId'] ?? '') === (string) $data['orderId']) {
    try {
        require_once __DIR__ . '/../notify/mail.php';
        if (notify_claim($orderId, 'addi')) {
            $ok = notify_send_order_email($orderId, $prev['summary'], 'addi', [
                'approvedAmount' => (float) ($data['approvedAmount'] ?? 0),
            ]);
            if (!$ok) notify_release($orderId, 'addi');
        }
    } catch (Throwable $e) {
        // El aviso por correo nunca debe impedir responder a Addi
    }
}

// Addi exige responder 200 con el mismo cuerpo recibido
http_response_code(200);
header('Content-Type: application/json; charset=utf-8');
echo $raw;
