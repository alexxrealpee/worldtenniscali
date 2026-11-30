<?php
// Entrega una foto pública de productos (sneakers/) desde el mismo dominio de la tienda,
// para que el panel pueda comprimirla en el navegador (Firebase Storage no tiene CORS).
declare(strict_types=1);

const IMG_BUCKET = 'worldtenniscali-551d9.firebasestorage.app';
const IMG_MAX_BYTES = 15 * 1024 * 1024;

$path = (string) ($_GET['path'] ?? '');
if (!preg_match('#^sneakers/[A-Za-z0-9._\-]{1,160}$#', $path)) {
    http_response_code(400);
    exit;
}

$url = 'https://firebasestorage.googleapis.com/v0/b/' . IMG_BUCKET . '/o/' . rawurlencode($path) . '?alt=media';
$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 40,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_MAXFILESIZE => IMG_MAX_BYTES,
]);
$body = curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
$type = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
curl_close($ch);

if ($body === false || $status !== 200 || strlen($body) > IMG_MAX_BYTES) {
    http_response_code($status === 404 ? 404 : 502);
    exit;
}
if (!preg_match('#^image/(jpeg|png|webp|avif|gif)#', $type)) {
    http_response_code(415);
    exit;
}
header('Content-Type: ' . $type);
header('Content-Length: ' . strlen($body));
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
echo $body;
