<?php
declare(strict_types=1);

namespace App\Services;

/**
 * What each MS plan allows in this project. MS only says which plan the account has;
 * the limits and the counting live here. null = unlimited.
 * records = synced records (tasks, sessions, notes, habits, logs…). Without an account nothing is limited.
 */
final class PlanLimits
{
    private const PLANS = [
        'user' => ['records' => 2000],
        'member' => ['records' => 20000],
        'contributor' => ['records' => null],
    ];

    /** @return array<string, int|null> */
    public static function for(string $plan): array
    {
        return self::PLANS[$plan] ?? self::PLANS['user'];
    }

    public static function limit(string $plan, string $key): ?int
    {
        return self::for($plan)[$key] ?? null;
    }
}
