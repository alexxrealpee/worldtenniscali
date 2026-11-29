<?php
// Estado del pago con Addi de un pedido (para la tienda y el panel de administración).
declare(strict_types=1);
require __DIR__ . '/lib.php';

$orderId = (string) ($_GET['orderId'] ?? '');
if (!preg_match('/^CS-\d{5}$/', $orderId)) addi_json(['error' => 'Pedido inválido'], 400);
$o = addi_read_order($orderId);
if (!$o) addi_json(['orderId' => $orderId, 'status' => 'UNKNOWN']);
addi_json([
    'orderId' => $orderId,
    'status' => $o['status'] ?? 'UNKNOWN',
    'approvedAmount' => $o['approvedAmount'] ?? null,
    'updatedAt' => $o['updatedAt'] ?? null,
]);
