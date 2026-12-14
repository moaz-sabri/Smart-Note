<?php
declare(strict_types=1);

// Synced stores for the ms-sync module (Foundation): store => largest record in bytes.
// Must match src/js/domain/schema.js STORES. settings stay on the device.
$record = 65536;

return [
    'stores' => array_fill_keys(['tasks', 'sessions', 'templates', 'notes', 'habits', 'habitLogs'], $record),
];
