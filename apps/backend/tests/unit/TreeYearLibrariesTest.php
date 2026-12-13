<?php

use CodeIgniter\Test\CIUnitTestCase;
use App\Libraries\ClaimService;
use App\Libraries\SlotDayMaterializer;
use App\Libraries\WagerService;

/**
 * @internal
 */
final class TreeYearLibrariesTest extends CIUnitTestCase
{
    public function testLibrariesAreLoadable(): void
    {
        $this->assertTrue(class_exists(ClaimService::class));
        $this->assertTrue(class_exists(SlotDayMaterializer::class));
        $this->assertTrue(class_exists(WagerService::class));
    }

    public function testDayHas288FiveMinuteSlots(): void
    {
        // Pur 5mn : 24h × 12 slots × 5mn.
        $this->assertSame(288, SlotDayMaterializer::SLOTS_PER_DAY);
        $this->assertSame(105120, SlotDayMaterializer::SLOTS_PER_DAY * 365);
    }

    public function testDayScheduleCoversTwentyFourHours(): void
    {
        $m = new SlotDayMaterializer();
        $ref = new ReflectionClass($m);
        $method = $ref->getMethod('daySchedule');
        $method->setAccessible(true);
        /** @var array<int,string> $map */
        $map = $method->invoke($m);
        $this->assertCount(24, $map);
        $this->assertSame('SLEEP', $map[0]);
        $this->assertSame('SPORT', $map[7]);
        $this->assertSame('SOCIETE', $map[8]);
        $this->assertSame('RESURGENCES', $map[12]);
        $this->assertSame('TRANSITION', $map[18]);
        $this->assertSame('CULTURE', $map[19]);
        $this->assertSame('PERSO', $map[20]);
    }
}
