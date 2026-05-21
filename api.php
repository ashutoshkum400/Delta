<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function json_response($data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data);
    exit;
}

function request_json(): array {
    $raw = file_get_contents('php://input') ?: '';
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function db_config(): array {
    $config = [
        'host' => getenv('DB_HOST') ?: 'localhost',
        'port' => (int) (getenv('DB_PORT') ?: 3306),
        'database' => getenv('DB_NAME') ?: 'delta',
        'user' => getenv('DB_USER') ?: 'root',
        'password' => getenv('DB_PASSWORD') ?: '',
    ];

    $localConfig = __DIR__ . '/db_config.php';
    if (file_exists($localConfig)) {
        $fileConfig = require $localConfig;
        if (is_array($fileConfig)) {
            $config = array_merge($config, $fileConfig);
        }
    }

    return $config;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;

    $config = db_config();
    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $config['host'],
        $config['port'],
        $config['database']
    );

    $pdo = new PDO($dsn, $config['user'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    return $pdo;
}

function route_path(): string {
    $path = $_SERVER['PATH_INFO'] ?? '';
    if ($path === '') {
        $uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: '';
        $script = $_SERVER['SCRIPT_NAME'] ?? '/api.php';
        if (substr($uriPath, 0, strlen($script)) === $script) {
            $path = substr($uriPath, strlen($script));
        }
    }
    return trim($path, '/');
}

function normalize_user(array $row): array {
    $interests = [];
    if (!empty($row['interests'])) {
        $decoded = json_decode((string) $row['interests'], true);
        $interests = is_array($decoded) ? $decoded : [];
    }

    return [
        'id' => $row['id'] ?? $row['email'],
        'first_name' => $row['first_name'] ?? '',
        'last_name' => $row['last_name'] ?? '',
        'email' => $row['email'] ?? '',
        'location' => $row['location'] ?? '',
        'bio' => $row['bio'] ?? '',
        'interests' => $interests,
        'dob' => $row['dob'] ?? '',
        'last_active' => (int) ($row['last_active'] ?? time() * 1000),
        'device_type' => $row['device_type'] ?? 'web',
    ];
}

try {
    $route = route_path();
    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET' && $route === 'health') {
        json_response(['ok' => true]);
    }

    if ($method === 'GET' && $route === 'search') {
        $q = trim($_GET['q'] ?? '');
        $limit = max(1, min(50, (int) ($_GET['limit'] ?? 10)));
        if ($q === '') json_response([]);

        $pattern = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $q) . '%';
        $stmt = db()->prepare(
            "SELECT id, first_name, last_name, email, location, bio, interests, dob, last_active, device_type
             FROM users
             WHERE first_name LIKE :pattern
                OR last_name LIKE :pattern
                OR CONCAT(first_name, ' ', last_name) LIKE :pattern
                OR email LIKE :pattern
                OR location LIKE :pattern
                OR interests LIKE :pattern
             ORDER BY last_active DESC
             LIMIT {$limit}"
        );
        $stmt->execute(['pattern' => $pattern]);
        json_response(array_map('normalize_user', $stmt->fetchAll()));
    }

    if ($method === 'POST' && $route === 'users/sync') {
        $user = request_json();
        if (empty($user['email']) || empty($user['firstName'])) {
            json_response(['error' => 'missing_params'], 400);
        }

        $stmt = db()->prepare(
            "INSERT INTO users (first_name, last_name, email, location, bio, interests, dob, last_active, device_type)
             VALUES (:first_name, :last_name, :email, :location, :bio, :interests, :dob, :last_active, :device_type)
             ON DUPLICATE KEY UPDATE
                first_name = VALUES(first_name),
                last_name = VALUES(last_name),
                location = VALUES(location),
                bio = VALUES(bio),
                interests = VALUES(interests),
                dob = VALUES(dob),
                last_active = VALUES(last_active),
                device_type = VALUES(device_type),
                updated_at = CURRENT_TIMESTAMP"
        );
        $stmt->execute([
            'first_name' => $user['firstName'],
            'last_name' => $user['lastName'] ?? '',
            'email' => $user['email'],
            'location' => $user['location'] ?? '',
            'bio' => $user['bio'] ?? '',
            'interests' => json_encode($user['interests'] ?? []),
            'dob' => $user['dob'] ?: null,
            'last_active' => (int) ($user['lastActive'] ?? round(microtime(true) * 1000)),
            'device_type' => $user['device']['type'] ?? 'web',
        ]);
        json_response(['ok' => true]);
    }

    if ($method === 'GET' && preg_match('#^messages/(.+)$#', $route, $matches)) {
        $peerEmail = urldecode($matches[1]);
        $currentEmail = trim($_GET['currentEmail'] ?? '');
        if ($peerEmail === '' || $currentEmail === '') json_response(['error' => 'missing_params'], 400);

        $stmt = db()->prepare(
            "SELECT COALESCE(client_id, CAST(id AS CHAR)) AS id,
                    sender_email AS senderEmail,
                    sender_name AS senderName,
                    receiver_email AS receiverEmail,
                    receiver_name AS receiverName,
                    body,
                    status,
                    device_type AS deviceType,
                    created_at AS createdAt,
                    read_at AS readAt
             FROM messages
             WHERE (sender_email = :current1 AND receiver_email = :peer1)
                OR (sender_email = :peer2 AND receiver_email = :current2)
             ORDER BY created_at ASC
             LIMIT 200"
        );
        $stmt->execute([
            'current1' => $currentEmail,
            'peer1' => $peerEmail,
            'peer2' => $peerEmail,
            'current2' => $currentEmail,
        ]);

        $messages = array_map(function ($row) {
            $row['device'] = ['type' => $row['deviceType'] ?: 'web'];
            return $row;
        }, $stmt->fetchAll());

        json_response($messages);
    }

    if ($method === 'POST' && $route === 'messages') {
        $message = request_json();
        if (empty($message['senderEmail']) || empty($message['receiverEmail']) || empty($message['body'])) {
            json_response(['error' => 'missing_params'], 400);
        }

        $clientId = $message['id'] ?? ('php_' . time() . '_' . bin2hex(random_bytes(4)));
        $createdAt = (int) ($message['createdAt'] ?? round(microtime(true) * 1000));
        $deviceType = $message['device']['type'] ?? 'web';

        $stmt = db()->prepare(
            "INSERT INTO messages
                (client_id, sender_email, sender_name, receiver_email, receiver_name, body, status, device_type, created_at)
             VALUES
                (:client_id, :sender_email, :sender_name, :receiver_email, :receiver_name, :body, 'sent', :device_type, :created_at)
             ON DUPLICATE KEY UPDATE body = VALUES(body), status = VALUES(status)"
        );
        $stmt->execute([
            'client_id' => $clientId,
            'sender_email' => $message['senderEmail'],
            'sender_name' => $message['senderName'] ?? 'User',
            'receiver_email' => $message['receiverEmail'],
            'receiver_name' => $message['receiverName'] ?? 'User',
            'body' => $message['body'],
            'device_type' => $deviceType,
            'created_at' => $createdAt,
        ]);

        $saved = [
            'id' => $clientId,
            'senderEmail' => $message['senderEmail'],
            'senderName' => $message['senderName'] ?? 'User',
            'receiverEmail' => $message['receiverEmail'],
            'receiverName' => $message['receiverName'] ?? 'User',
            'body' => $message['body'],
            'status' => 'sent',
            'createdAt' => $createdAt,
            'readAt' => null,
            'device' => ['type' => $deviceType],
        ];

        json_response(['ok' => true, 'message' => $saved]);
    }

    if ($method === 'POST' && in_array($route, ['friend', 'follow'], true)) {
        $data = request_json();
        $senderId = $data['senderId'] ?? null;
        $targetId = $data['targetId'] ?? null;
        if (!$senderId || !$targetId) json_response(['error' => 'missing_params'], 400);

        $status = $route === 'friend' ? 'pending' : 'accepted';
        $stmt = db()->prepare(
            "INSERT INTO relationships (follower_id, followed_id, status)
             VALUES (:sender_id, :target_id, :status)
             ON DUPLICATE KEY UPDATE status = VALUES(status)"
        );
        $stmt->execute([
            'sender_id' => $senderId,
            'target_id' => $targetId,
            'status' => $status,
        ]);
        json_response(['ok' => true]);
    }

    if ($method === 'POST' && $route === 'like') {
        $data = request_json();
        $senderId = $data['senderId'] ?? null;
        $targetId = $data['targetId'] ?? null;
        if (!$senderId || !$targetId) json_response(['error' => 'missing_params'], 400);

        $stmt = db()->prepare(
            "INSERT INTO likes (user_id, liked_user_id, created_at)
             VALUES (:sender_id, :target_id, NOW())
             ON DUPLICATE KEY UPDATE created_at = VALUES(created_at)"
        );
        $stmt->execute([
            'sender_id' => $senderId,
            'target_id' => $targetId,
        ]);
        json_response(['ok' => true]);
    }

    json_response(['error' => 'not_found', 'route' => $route], 404);
} catch (Throwable $error) {
    json_response(['error' => 'server_error', 'message' => $error->getMessage()], 500);
}
