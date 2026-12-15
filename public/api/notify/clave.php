<?php
// Correo con el enlace para crear o recuperar la contraseña.
// Antes de enviar confirma con la tienda que el enlace existe (no usa claves compartidas).
declare(strict_types=1);

const CLAVE_FROM = 'pedidos@worldtenniscali.com'; // mismo remitente que los avisos de pedidos (ya funciona en Hostinger)
const CLAVE_FROM_NAME = 'WORLDTENNISCALI';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function clave_out(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') clave_out(405, ['ok' => false]);

$in = json_decode((string) file_get_contents('php://input'), true);
$email = filter_var((string) ($in['email'] ?? ''), FILTER_VALIDATE_EMAIL);
$enlace = (string) ($in['enlace'] ?? '');
$nueva = !empty($in['nueva']);
if (!$email || !preg_match('#^https://worldtenniscali\.com/\#nueva-clave/[A-Za-z0-9_-]{20,80}$#', $enlace)) {
    clave_out(400, ['ok' => false]);
}

// Solo se envía si la tienda confirma que creó este enlace para este correo (una sola vez)
$token = substr($enlace, strrpos($enlace, '/') + 1);
$base = getenv('CORREO_TIENDA_URL') ?: 'https://worldtenniscali.com';
$ch = curl_init($base . '/api/cuenta/correo-valido');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
    CURLOPT_POSTFIELDS => json_encode(['token' => $token, 'email' => $email]),
]);
curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);
if ($status !== 200) clave_out(403, ['ok' => false, 'error' => 'enlace no confirmado']);

$e = static fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
$titulo = $nueva ? 'Crea tu contraseña de WORLDTENNISCALI' : 'Recupera tu contraseña de WORLDTENNISCALI';
$texto1 = $nueva
    ? 'Nuestra tienda se actualizó y ahora entras con tu correo y una contraseña. Toca el botón para crearla; tus pedidos siguen en tu cuenta.'
    : 'Recibimos una solicitud para cambiar tu contraseña. Toca el botón para crear una nueva.';
$html = '<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,sans-serif;color:#111">'
    . '<div style="max-width:520px;margin:0 auto;padding:24px"><div style="background:#fff;border:1px solid #e5e5e5;border-radius:12px;padding:24px">'
    . '<h1 style="font-size:20px;margin:0 0 12px">' . $e($titulo) . '</h1>'
    . '<p style="font-size:14px;line-height:1.5;margin:0 0 20px">' . $e($texto1) . '</p>'
    . '<p style="margin:0 0 20px"><a href="' . $e($enlace) . '" style="background:#000;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block;font-weight:bold">'
    . ($nueva ? 'Crear contraseña' : 'Cambiar contraseña') . '</a></p>'
    . '<p style="font-size:12px;color:#707070;line-height:1.5;margin:0">El enlace sirve una sola vez y vence en 2 horas. Si no lo pediste, ignora este correo.</p>'
    . '</div></div></body></html>';
$text = $titulo . "\n\n" . $texto1 . "\n\n" . $enlace . "\n\nEl enlace sirve una sola vez y vence en 2 horas. Si no lo pediste, ignora este correo.\n";

$boundary = 'wtc' . bin2hex(random_bytes(8));
$headers = [
    'MIME-Version: 1.0',
    'From: ' . CLAVE_FROM_NAME . ' <' . CLAVE_FROM . '>',
    'Content-Type: multipart/alternative; boundary="' . $boundary . '"',
];
$message = "--$boundary\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
    . chunk_split(base64_encode($text))
    . "--$boundary\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
    . chunk_split(base64_encode($html))
    . "--$boundary--";

$ok = mail($email, '=?UTF-8?B?' . base64_encode($titulo) . '?=', $message, implode("\r\n", $headers), '-f' . CLAVE_FROM);
clave_out($ok ? 200 : 500, ['ok' => $ok]);
