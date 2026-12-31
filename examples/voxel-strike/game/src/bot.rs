//! Plays the game by itself, with the same buttons as the player, when nobody touches the title screen.

use crate::terrain::{self, CENTER};
use crate::world::{Input, Kind, World};

pub fn play(world: &World) -> Input {
    let player = &world.player;
    let (px, pz, pd) = (player.x, player.z, world.distance);
    // Where to go: a gift, else the line of fire of the closest enemy.
    let gift = world.pickups.iter().find(|pickup| pickup.d - pd > 0.0 && pickup.d - pd < 90.0);
    let prey = world
        .enemies
        .iter()
        .filter(|enemy| enemy.d - pd > 25.0 && enemy.kind != Kind::Mine)
        .min_by(|a, b| (a.d + (a.x - px).abs()).total_cmp(&(b.d + (b.x - px).abs())));
    let (mut to_x, mut to_z) = match (gift, prey) {
        (Some(gift), _) => (gift.x, gift.z),
        (_, Some(enemy)) => (enemy.x, enemy.z),
        _ => (CENTER, 38.0),
    };
    // Dangers push away: shots and enemies that are about to cross the ship.
    let mut push = (0.0, 0.0);
    let mut avoid = |x: f32, z: f32, frames: f32, wide: f32| {
        let (dx, dz) = (px - x, pz - z);
        let gap = dx.hypot(dz);
        if frames > -3.0 && frames < 45.0 && gap < wide {
            let strength = (wide - gap) * 6.0 / (1.0 + frames.max(0.0) * 0.05);
            let (dx, dz) = if gap < 0.5 { (if px > CENTER { -1.0 } else { 1.0 }, 0.3) } else { (dx / gap, dz / gap) };
            push = (push.0 + dx * strength, push.1 + dz * strength);
        }
    };
    for star in &world.stars {
        let frames = (star.d - pd) / (0.9 - star.speed_d);
        avoid(star.x + star.speed_x * frames, star.z + star.speed_z * frames, frames, 11.0);
    }
    for enemy in &world.enemies {
        avoid(enemy.x, enemy.z, (enemy.d - pd) / 1.4, 19.0);
    }
    if push != (0.0, 0.0) {
        (to_x, to_z) = (px + push.0, pz + push.1);
    }
    // Stays above the ground to come.
    let ground = (0..8).map(|step| terrain::height(px, pd + step as f32 * 5.0)).fold(0.0, f32::max);
    to_z = to_z.max(ground + 8.0);
    to_x = to_x.clamp(CENTER - 42.0, CENTER + 42.0);
    let danger = player.shield <= 2 && world.stars.len() + world.enemies.len() > 3;
    Input {
        left: to_x < px - 2.0,
        right: to_x > px + 2.0,
        down: to_z < pz - 2.0,
        up: to_z > pz + 2.0,
        fire: true,
        bomb: player.bombs > 0 && player.safe <= 0 && world.time % 90 == 0 && (danger || world.boss().is_some_and(|boss| boss.d - pd < 120.0)),
    }
}
