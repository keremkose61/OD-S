<?php
declare(strict_types=1);

/**
 * ODİS — İzole Sentetik Demo Ortamı Yapılandırma Şablonu (odis_demo)
 * Kullanım: Bu dosyayı git-ignored `config.demo.php` olarak kopyalayın ve
 * `ODIS_ENV=demo` ortamında en az yetkili `odis_demo_user` kimliğini girin.
 */
return [
    'database' => [
        'host'     => '127.0.0.1',
        'port'     => 3306,
        'name'     => 'odis_demo',
        'username' => 'odis_demo_user',
        'password' => getenv('ODIS_DEMO_DB_PASS') ?: '',
        'charset'  => 'utf8mb4',
    ],
    'session' => [
        'name'         => 'ODISDEMOSESSID',
        'idle_timeout' => 1800,
        'force_secure' => false,
    ],
];
