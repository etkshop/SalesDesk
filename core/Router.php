<?php
// core/Router.php — простой роутер для API

class Router {
    private $routes = [];

    public function add(string $action, callable $handler): self {
        $this->routes[$action] = $handler;
        return $this;
    }

    public function dispatch(string $action): void {
        if (!isset($this->routes[$action])) {
            http_response_code(400);
            echo json_encode(['error' => 'Неизвестное действие: ' . $action]);
            exit;
        }
        try {
            call_user_func($this->routes[$action]);
        } catch (Throwable $e) {
            error_log('[API] ' . $action . ': ' . $e->getMessage());
            if (!headers_sent()) {
                http_response_code(500);
                echo json_encode(['success'=>false,'error'=>'Ошибка сервера. Проверьте журнал ошибок.']);
            }
        }
    }

    public function getRoutes(): array {
        return array_keys($this->routes);
    }
}