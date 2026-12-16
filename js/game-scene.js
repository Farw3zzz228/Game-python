import { generateAllPixelTextures } from "./pixel-art.js";

const SCALE = 3; // 16x16 * 3 = 48px на клетку без сглаживания
const TILE_PX = 16 * SCALE;

// Карта кадров для assets/sprites/hero_sheet.png (4 столбца x 3 строки, кадр 64x64)
// Строка 0 (покой):  0=down, 1=right, 2=up, 3=left
// Строка 1 (ходьба): 4=down, 5=right, 6=up, 7=left
// Строка 2 (атака):  8=down, 9=right, 10=up, 11=left
const DIR_COL = { down: 0, right: 1, up: 2, left: 3 };

export class ChapelScene extends Phaser.Scene {
  constructor() {
    super({ key: "ChapelScene" });
    this.worldState = null;
    this.soundEngine = null;
    this.onHeroMoved = null;
    this.worldObjects = [];
    this.tileSprites = [];
    this.tileGrid = {};
    this.waterTiles = [];
    this.swampTiles = [];
    this.lavaTiles = [];
    this.grassTiles = [];
    this.torchSprites = [];
    this.doorSprites = new Map();
    this.chestSprites = new Map();
    this.itemSprites = new Map();
    this.enemySprites = new Map();
    this.gridGraphics = null;
    this.gridLabels = [];
    this.gridVisible = false;
    this.heroSprite = null;
    this.heroShadow = null;
    this.heroAura = null;
    this.iskraSprite = null;
    this.speechContainer = null;
    this.animTick = 0;
    this.walkStepParity = 0;
    this.isPlayingEvents = false;
    this.heroFacing = "right";
    this.useHeroSheet = false;
  }

  init(data) {
    this.worldState = data.worldState;
    this.soundEngine = data.soundEngine;
    this.onHeroMoved = data.onHeroMoved || (() => {});
  }

  preload() {
    this.load.on("loaderror", () => {});
    this.load.spritesheet("hero_sheet", "assets/sprites/hero_sheet.png", {
      frameWidth: 64,
      frameHeight: 64
    });
    this.load.image("kenney_dungeon", "assets/kenney/tiny_dungeon_tilemap.png");
    this.load.image("kenney_town", "assets/kenney/tiny_town_tilemap.png");
  }

  create() {
    generateAllPixelTextures(this);
    this.useHeroSheet = this.textures.exists("hero_sheet");
    this._rebuildAll();

    this.time.addEvent({
      delay: 260,
      loop: true,
      callback: () => this._tickAmbientAnimations()
    });
  }

  /**
   * Полностью перестраивает карту при переходе в новую главу без перезагрузки страницы.
   */
  loadChapterWorld(newWorldState) {
    this.worldState = JSON.parse(JSON.stringify(newWorldState));
    this._rebuildAll();
  }

  _clearWorldObjects() {
    for (const obj of this.worldObjects) {
      try { obj.destroy(); } catch (_) {}
    }
    this.worldObjects = [];
    this.tileSprites = [];
    this.tileGrid = {};
    this.waterTiles = [];
    this.swampTiles = [];
    this.lavaTiles = [];
    this.grassTiles = [];
    this.torchSprites = [];
    this.doorSprites.clear();
    this.chestSprites.clear();
    this.itemSprites.clear();
    this.enemySprites.clear();
    this.gridLabels = [];
    this.gridGraphics = null;
    this.heroSprite = null;
    this.heroShadow = null;
    this.heroAura = null;
    this.iskraSprite = null;
    this.speechContainer = null;
  }

  _track(obj) {
    this.worldObjects.push(obj);
    return obj;
  }

  _rebuildAll() {
    this._clearWorldObjects();
    if (!this.worldState || this.worldState.workshop_mode) return;
    this.heroFacing = (this.worldState.hero && this.worldState.hero.facing) || "right";
    this._buildMap();
    this._buildEntities();
    this._buildHeroAndIskra();
    this._buildGridOverlay();
    this._setupCamera();
    if (this.worldState.map && this.worldState.map.tiles) {
      const m = this.worldState.map;
      for (let y = 0; y < m.height; y++) {
        for (let x = 0; x < m.width; x++) {
          const spr = this.tileGrid[`${x},${y}`];
          if (spr && m.tiles[y][x] === 9) spr.setTexture("tile_wood");
          else if (spr && m.tiles[y][x] === 15) spr.setTexture("tile_swamp_0");
          else if (spr && m.tiles[y][x] === 3) spr.setTexture("tile_water_0");
        }
      }
    }
    this._applyColorState(Boolean(this.worldState.color_restored));
  }

  _tileCenter(tx, ty) {
    return { x: tx * TILE_PX + TILE_PX / 2, y: ty * TILE_PX + TILE_PX / 2 };
  }

  _heroPrefix() {
    return this.worldState.hero.outfit === "awakened" ? "hero_awakened_" : "hero_";
  }

  _setHeroPose(pose, direction = null) {
    if (!this.heroSprite) return;
    const dir = direction || this.heroFacing || "right";
    this.heroFacing = dir;
    const col = DIR_COL[dir] !== undefined ? DIR_COL[dir] : 1;

    if (this.useHeroSheet) {
      let frameIdx = col; // idle (row 0)
      if (pose === "walk") frameIdx = 4 + col;        // row 1
      else if (pose === "attack") frameIdx = 8 + col; // row 2
      else if (pose === "victory") frameIdx = 8;      // sword raised/front
      else if (pose === "cast") frameIdx = 0;         // front facing
      this.heroSprite.setTexture("hero_sheet", frameIdx);
      return;
    }

    // Резервный процедурный спрайт, если hero_sheet.png не загрузился
    const pref = this._heroPrefix();
    if (pose === "walk") {
      if (dir === "left") this.heroSprite.setTexture(pref + "walk_l0");
      else if (dir === "up") this.heroSprite.setTexture(pref + "walk_up");
      else if (dir === "down") this.heroSprite.setTexture(pref + "idle_1");
      else this.heroSprite.setTexture(pref + "walk_r0");
    } else if (pose === "attack") {
      this.heroSprite.setTexture(pref + "attack");
    } else if (pose === "cast") {
      this.heroSprite.setTexture(pref + "cast");
    } else if (pose === "victory") {
      this.heroSprite.setTexture(pref + "victory");
    } else {
      this.heroSprite.setTexture(pref + (this.animTick % 2 === 0 ? "idle_0" : "idle_1"));
    }
  }

  _buildMap() {
    const map = this.worldState.map;
    const tileKeyMap = {
      0: "tile_floor_0",
      1: "tile_wall",
      2: "tile_grass_0",
      3: "tile_water_0",
      4: "tile_pillar",
      5: "tile_carpet",
      6: "tile_altar",
      7: "tile_floor_cracked",
      8: "tile_dirt",
      9: "tile_wood",
      10: "tile_wood_wall",
      11: "tile_bush",
      12: "tile_cobble",
      13: "tile_castle_wall",
      14: "tile_royal_carpet",
      15: "tile_swamp_0",
      16: "tile_moss",
      17: "tile_cave_floor",
      18: "tile_cave_wall",
      19: "tile_wood",
      20: "tile_bookshelf",
      21: "tile_market_floor",
      22: "tile_market_stall",
      23: "tile_forge_floor",
      24: "tile_lava_0",
      25: "tile_floor_cracked",
      26: "tile_cave_wall",
      27: "tile_archive_floor",
      28: "tile_wall",
      29: "tile_citadel_floor",
      30: "tile_void_wall",
    };

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const code = map.tiles[y][x];
        const pos = this._tileCenter(x, y);
        const key = tileKeyMap[code] || "tile_floor_0";
        const spr = this._track(this.add.image(pos.x, pos.y, key).setScale(SCALE).setDepth(1));
        this.tileSprites.push(spr);
        this.tileGrid[`${x},${y}`] = spr;
        if (code === 3) this.waterTiles.push(spr);
        if (code === 15) this.swampTiles.push(spr);
        if (code === 24) this.lavaTiles.push(spr);
        if (code === 2) this.grassTiles.push(spr);
      }
    }

    for (const fl of map.decor_flowers || []) {
      const pos = this._tileCenter(fl.x, fl.y);
      this._track(this.add.image(pos.x, pos.y, "decor_flower").setScale(SCALE).setDepth(2));
    }

    for (const t of map.torches || []) {
      const pos = this._tileCenter(t.x, t.y);
      const glow = this._track(this.add.circle(pos.x, pos.y, 44, 0xffaa33, 0.14).setDepth(2));
      const spr = this._track(this.add.image(pos.x, pos.y, "torch_0").setScale(SCALE).setDepth(4));
      this.torchSprites.push({ spr, glow, phase: Math.floor(Math.random() * 3), x: pos.x, y: pos.y });
    }
  }

  _enemyTextureBase(enemyType) {
    const map = {
      boss: "enemy_boss",
      golem: "enemy_golem",
      shadow: "enemy_shadow",
      goblin: "enemy_goblin",
      wolf: "enemy_wolf",
      troll: "enemy_troll",
      guard: "enemy_guard",
      gargoyle: "enemy_gargoyle",
      sphinx: "enemy_sphinx",
      ghost: "enemy_ghost",
      bandit: "enemy_bandit",
      werewolf: "enemy_werewolf",
      slime: "enemy_slime",
      hydra: "enemy_hydra",
      bat: "enemy_bat",
      eternal_golem: "enemy_boss",
      mimic: "enemy_mimic",
      baron: "enemy_baron",
      dragon: "enemy_dragon",
      demon: "enemy_demon",
      devourer: "enemy_shadow",
      king: "enemy_king",
    };
    return map[enemyType] || "enemy_shadow";
  }

  _buildEntities() {
    for (const door of this.worldState.doors || []) {
      const pos = this._tileCenter(door.x, door.y);
      const spr = this._track(
        this.add
          .image(pos.x, pos.y, door.opened ? "door_open" : "door_closed")
          .setScale(SCALE)
          .setDepth(5)
      );
      this.doorSprites.set(door.id, spr);
    }

    for (const chest of this.worldState.chests || []) {
      const pos = this._tileCenter(chest.x, chest.y);
      const shadow = this._track(this.add.image(pos.x, pos.y + 15, "shadow_oval").setScale(SCALE).setDepth(4));
      const spr = this._track(
        this.add
          .image(pos.x, pos.y, chest.opened ? "chest_open" : "chest_closed")
          .setScale(SCALE)
          .setDepth(6)
      );
      this.chestSprites.set(chest.id, { spr, shadow });
    }

    for (const item of this.worldState.items || []) {
      const pos = this._tileCenter(item.x, item.y);
      const texKey = "item_" + (item.icon || "scroll");
      const shadow = this._track(this.add.image(pos.x, pos.y + 14, "shadow_oval").setScale(SCALE * 0.7).setDepth(4));
      const spr = this._track(this.add.image(pos.x, pos.y, texKey).setScale(SCALE).setDepth(7));
      const visible = !item.taken && !item.hidden;
      spr.setVisible(visible);
      shadow.setVisible(visible);
      this.itemSprites.set(item.id, { spr, shadow, baseY: pos.y });
    }

    for (const enemy of this.worldState.enemies || []) {
      const pos = this._tileCenter(enemy.x, enemy.y);
      const shadow = this._track(
        this.add.image(pos.x, pos.y + 17, "shadow_oval").setScale(SCALE * (enemy.is_boss ? 1.25 : 0.95)).setDepth(5)
      );
      const baseTex = this._enemyTextureBase(enemy.type);
      const spr = this._track(
        this.add
          .image(pos.x, pos.y, baseTex + "_0")
          .setScale(enemy.is_boss ? SCALE * 1.22 : SCALE)
          .setDepth(8)
      );

      let shieldRing = null;
      if (enemy.is_boss) {
        shieldRing = this._track(
          this.add
            .circle(pos.x, pos.y, 32, 0x8a5cf6, 0.2)
            .setStrokeStyle(2, 0xc4b5fd, 0.85)
            .setDepth(9)
        );
      }

      const hpBg = this._track(this.add.rectangle(pos.x, pos.y - 30, 38, 6, 0x1b1715).setDepth(12));
      const hpBar = this._track(
        this.add.rectangle(pos.x - 18, pos.y - 30, 36, 4, enemy.is_boss ? 0xc084fc : 0xe0564b)
          .setOrigin(0, 0.5)
          .setDepth(13)
      );

      const alive = enemy.hp > 0;
      spr.setVisible(alive);
      shadow.setVisible(alive);
      hpBg.setVisible(alive);
      hpBar.setVisible(alive);
      if (shieldRing) shieldRing.setVisible(alive && Boolean(enemy.shielded));
      hpBar.width = 36 * Math.max(0, enemy.hp / enemy.max_hp);

      this.enemySprites.set(enemy.id, { spr, shadow, shieldRing, hpBg, hpBar, data: enemy, baseY: pos.y, baseTex });
    }
  }

  _buildHeroAndIskra() {
    const hero = this.worldState.hero;
    const pos = this._tileCenter(hero.x, hero.y);

    // Мягкая золотистая аура пробуждённого рыцаря (после победы над боссом Главы 1)
    this.heroAura = this._track(
      this.add.circle(pos.x, pos.y + 8, 22, 0xf2c96b, 0.16).setDepth(7)
    );
    this.heroAura.setVisible(hero.outfit === "awakened");

    this.heroShadow = this._track(
      this.add.image(pos.x, pos.y + 17, "shadow_oval").setScale(SCALE).setDepth(8)
    );

    if (this.useHeroSheet) {
      // У спрайта из листа уже есть аккуратная тень под ногами
      this.heroShadow.setVisible(false);
      const col = DIR_COL[this.heroFacing] !== undefined ? DIR_COL[this.heroFacing] : 1;
      this.heroSprite = this._track(
        this.add.sprite(pos.x, pos.y - 6, "hero_sheet", col).setScale(1.0).setDepth(10)
      );
    } else {
      this.heroSprite = this._track(
        this.add.image(pos.x, pos.y, this._heroPrefix() + "idle_0").setScale(SCALE).setDepth(10)
      );
    }

    this.iskraSprite = this._track(
      this.add.image(pos.x - 24, pos.y - 24, "iskra_0").setScale(SCALE * 0.85).setDepth(14)
    );
  }

  _heroSpriteY(tileCenterY) {
    return this.useHeroSheet ? tileCenterY - 6 : tileCenterY;
  }

  _buildGridOverlay() {
    const map = this.worldState.map;
    const g = this._track(this.add.graphics().setDepth(18));
    g.lineStyle(1, 0xf2c96b, 0.22);
    for (let x = 0; x <= map.width; x++) {
      g.lineBetween(x * TILE_PX, 0, x * TILE_PX, map.height * TILE_PX);
    }
    for (let y = 0; y <= map.height; y++) {
      g.lineBetween(0, y * TILE_PX, map.width * TILE_PX, y * TILE_PX);
    }
    g.setVisible(this.gridVisible);
    this.gridGraphics = g;

    for (let y = 1; y < map.height - 1; y++) {
      for (let x = 1; x < map.width - 1; x++) {
        if ([1, 10, 11, 13, 18, 20, 22, 24, 26, 28, 30].includes(map.tiles[y][x])) continue;
        const lbl = this._track(
          this.add
            .text(x * TILE_PX + 3, y * TILE_PX + 2, `${x},${y}`, {
              fontFamily: "monospace",
              fontSize: "10px",
              color: "#ffe69e",
              backgroundColor: "rgba(20,16,12,0.45)",
              padding: { x: 1, y: 0 }
            })
            .setDepth(19)
            .setVisible(this.gridVisible)
        );
        this.gridLabels.push(lbl);
      }
    }
  }

  toggleGrid() {
    this.gridVisible = !this.gridVisible;
    if (this.gridGraphics) this.gridGraphics.setVisible(this.gridVisible);
    for (const lbl of this.gridLabels) lbl.setVisible(this.gridVisible);
    return this.gridVisible;
  }

  _setupCamera() {
    const map = this.worldState.map;
    const worldW = map.width * TILE_PX;
    const worldH = map.height * TILE_PX;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.heroSprite, true, 0.12, 0.12);
    this.cameras.main.setRoundPixels(true);
  }

  _applyColorState(restored) {
    const wrapper = document.getElementById("game-stage-wrapper");
    if (!wrapper) return;
    if (restored) {
      wrapper.classList.remove("silence-filter");
      wrapper.classList.add("color-restored");
    } else {
      wrapper.classList.add("silence-filter");
      wrapper.classList.remove("color-restored");
    }
  }

  _tickAmbientAnimations() {
    if (!this.worldState || this.worldState.workshop_mode || !this.heroSprite) return;
    this.animTick++;
    const f2 = this.animTick % 2;

    for (const w of this.waterTiles) w.setTexture(f2 === 0 ? "tile_water_0" : "tile_water_1");
    for (const sw of this.swampTiles) sw.setTexture(f2 === 0 ? "tile_swamp_0" : "tile_swamp_1");
    for (const lv of this.lavaTiles) lv.setTexture(f2 === 0 ? "tile_lava_0" : "tile_lava_1");
    for (const gr of this.grassTiles) gr.setTexture(f2 === 0 ? "tile_grass_0" : "tile_grass_1");

    for (const t of this.torchSprites) {
      const idx = (this.animTick + t.phase) % 3;
      t.spr.setTexture("torch_" + idx);
      t.glow.setScale(0.95 + Math.random() * 0.15);
      t.glow.setAlpha(0.11 + Math.random() * 0.08);
    }

    for (const obj of this.itemSprites.values()) {
      if (obj.spr.visible) {
        obj.spr.y = obj.baseY + (f2 === 0 ? -2 : 2);
      }
    }

    if (!this.isPlayingEvents && this.heroSprite) {
      this._setHeroPose("idle", this.heroFacing);
      if (this.useHeroSheet) {
        const basePos = this._tileCenter(this.worldState.hero.x, this.worldState.hero.y);
        this.heroSprite.y = this._heroSpriteY(basePos.y) + (f2 === 0 ? 0 : -1);
      }
    }
    if (this.heroAura && this.heroAura.visible && this.heroSprite) {
      this.heroAura.setPosition(this.heroSprite.x, this.heroSprite.y + 14);
      this.heroAura.setScale(0.95 + f2 * 0.08);
    }
    if (this.iskraSprite && this.heroSprite) {
      this.iskraSprite.setTexture(f2 === 0 ? "iskra_0" : "iskra_1");
      const targetX = this.heroSprite.x - 24 + Math.sin(this.animTick * 0.5) * 6;
      const targetY = this.heroSprite.y - 22 + Math.cos(this.animTick * 0.6) * 5;
      this.tweens.add({
        targets: this.iskraSprite,
        x: targetX,
        y: targetY,
        duration: 240,
        ease: "Sine.easeInOut"
      });
    }

    for (const entry of this.enemySprites.values()) {
      if (!entry.spr.visible) continue;
      const frame1Key = entry.baseTex + "_1";
      if (this.textures.exists(frame1Key)) {
        entry.spr.setTexture(f2 === 0 ? entry.baseTex + "_0" : frame1Key);
      } else {
        entry.spr.y = entry.baseY + (f2 === 0 ? -1.5 : 1.5);
      }
      if (entry.shieldRing && entry.shieldRing.visible) {
        entry.shieldRing.setScale(0.96 + f2 * 0.08);
      }
    }
  }

  syncWorldState(newWorld) {
    this.worldState = JSON.parse(JSON.stringify(newWorld));
    if (this.worldState.workshop_mode || !this.heroSprite) return;

    const h = this.worldState.hero;
    const pos = this._tileCenter(h.x, h.y);
    this.heroFacing = h.facing || this.heroFacing || "right";
    this.heroSprite.setPosition(pos.x, this._heroSpriteY(pos.y));
    this.heroShadow.setPosition(pos.x, pos.y + 17);
    if (this.heroAura) {
      this.heroAura.setPosition(pos.x, pos.y + 8);
      this.heroAura.setVisible(h.outfit === "awakened");
    }
    this._setHeroPose("idle", this.heroFacing);
    this.onHeroMoved(h.x, h.y);

    for (const door of this.worldState.doors || []) {
      const spr = this.doorSprites.get(door.id);
      if (spr) spr.setTexture(door.opened ? "door_open" : "door_closed");
    }

    for (const chest of this.worldState.chests || []) {
      const obj = this.chestSprites.get(chest.id);
      if (obj) obj.spr.setTexture(chest.opened ? "chest_open" : "chest_closed");
    }

    for (const item of this.worldState.items || []) {
      const obj = this.itemSprites.get(item.id);
      if (obj) {
        const vis = !item.taken && !item.hidden;
        obj.spr.setVisible(vis);
        obj.shadow.setVisible(vis);
      }
    }

    for (const enemy of this.worldState.enemies || []) {
      const obj = this.enemySprites.get(enemy.id);
      if (obj) {
        obj.data = enemy;
        const alive = enemy.hp > 0;
        obj.spr.setVisible(alive);
        obj.shadow.setVisible(alive);
        obj.hpBg.setVisible(alive);
        obj.hpBar.setVisible(alive);
        obj.hpBar.width = 36 * Math.max(0, enemy.hp / enemy.max_hp);
        if (obj.shieldRing) obj.shieldRing.setVisible(alive && Boolean(enemy.shielded));
      }
    }

    this._applyColorState(Boolean(this.worldState.color_restored));
  }

  _showSpeechBubble(text) {
    if (this.speechContainer) {
      this.speechContainer.destroy();
      this.speechContainer = null;
    }
    const display = text.length > 68 ? text.slice(0, 65) + "..." : text;
    const txt = this.add.text(0, 0, display, {
      fontFamily: "system-ui, sans-serif",
      fontSize: "12px",
      fontStyle: "bold",
      color: "#222629",
      align: "center",
      wordWrap: { width: 185 }
    }).setOrigin(0.5);

    const padX = 10;
    const padY = 6;
    const bg = this.add.rectangle(0, 0, txt.width + padX * 2, txt.height + padY * 2, 0xffffff, 0.96)
      .setStrokeStyle(2, 0x788a72);

    const container = this.add
      .container(this.heroSprite.x, this.heroSprite.y - 44, [bg, txt])
      .setDepth(25);
    this.speechContainer = container;

    this.time.delayedCall(1850, () => {
      if (this.speechContainer === container) {
        this.tweens.add({
          targets: container,
          alpha: 0,
          y: container.y - 10,
          duration: 300,
          onComplete: () => {
            container.destroy();
            if (this.speechContainer === container) this.speechContainer = null;
          }
        });
      }
    });
  }

  _spawnBurst(x, y, colorHex, count = 14) {
    for (let i = 0; i < count; i++) {
      const p = this.add.image(x, y, "particle_dot").setTint(colorHex).setScale(1.8).setDepth(22);
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const dist = 18 + Math.random() * 34;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.4,
        duration: 420 + Math.random() * 240,
        ease: "Cubic.easeOut",
        onComplete: () => p.destroy()
      });
    }
  }

  _floatingText(x, y, msg, color = "#ffe69e") {
    const t = this.add.text(x, y - 16, msg, {
      fontFamily: "system-ui, sans-serif",
      fontSize: "14px",
      fontStyle: "bold",
      color,
      stroke: "#1b1715",
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(26);

    this.tweens.add({
      targets: t,
      y: y - 48,
      alpha: 0,
      duration: 850,
      ease: "Cubic.easeOut",
      onComplete: () => t.destroy()
    });
  }

  _wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  _directionBetween(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx < 0 ? "left" : "right";
    }
    return dy < 0 ? "up" : "down";
  }

  async playEventLog(events) {
    if (!this.heroSprite) return;
    this.isPlayingEvents = true;
    try {
      for (const ev of events) {
        if (ev.type === "move") {
          const target = this._tileCenter(ev.x, ev.y);
          const dir = ev.direction || "right";
          this.walkStepParity = (this.walkStepParity + 1) % 2;
          this._setHeroPose(this.walkStepParity === 1 ? "walk" : "idle", dir);
          if (this.soundEngine) this.soundEngine.playStep();

          const midTimer = this.time.delayedCall(92, () => {
            this._setHeroPose(this.walkStepParity === 1 ? "idle" : "walk", dir);
          });

          await new Promise((resolve) => {
            this.tweens.add({
              targets: [this.heroSprite],
              x: target.x,
              y: this._heroSpriteY(target.y),
              duration: 185,
              ease: "Linear",
              onUpdate: () => {
                this.heroShadow.setPosition(this.heroSprite.x, this.heroSprite.y + 17);
                if (this.heroAura) this.heroAura.setPosition(this.heroSprite.x, this.heroSprite.y + 14);
                if (this.speechContainer) {
                  this.speechContainer.setPosition(this.heroSprite.x, this.heroSprite.y - 44);
                }
              },
              onComplete: resolve
            });
          });
          midTimer.remove(false);
          this.worldState.hero.x = ev.x;
          this.worldState.hero.y = ev.y;
          this.worldState.hero.facing = dir;
          this.onHeroMoved(ev.x, ev.y);
        } else if (ev.type === "bump") {
          if (this.soundEngine) this.soundEngine.playBump();
          const dir = ev.direction || this._directionBetween(ev.x, ev.y, ev.target_x, ev.target_y);
          this._setHeroPose("walk", dir);
          const ox = this.heroSprite.x;
          const oy = this.heroSprite.y;
          const dx = Math.sign(ev.target_x - ev.x) * 8;
          const dy = Math.sign(ev.target_y - ev.y) * 8;
          await new Promise((resolve) => {
            this.tweens.add({
              targets: this.heroSprite,
              x: ox + dx,
              y: oy + dy,
              duration: 90,
              yoyo: true,
              onComplete: resolve
            });
          });
        } else if (ev.type === "speak") {
          this._setHeroPose("cast", this.heroFacing);
          if (this.soundEngine) this.soundEngine.playSpeak();
          this._showSpeechBubble(ev.text);
          this._spawnBurst(this.heroSprite.x, this.heroSprite.y - 10, 0xf2c96b, 8);
          await this._wait(520);
        } else if (ev.type === "look") {
          this._setHeroPose("cast", "down");
          this._spawnBurst(this.heroSprite.x, this.heroSprite.y, 0x88c9e8, 10);
          await this._wait(360);
        } else if (ev.type === "build_bridge") {
          this._setHeroPose("cast", ev.direction || "right");
          const spr = this.tileGrid[`${ev.x},${ev.y}`];
          if (spr) {
            spr.setTexture("tile_wood");
            this.swampTiles = this.swampTiles.filter((s) => s !== spr);
            this.waterTiles = this.waterTiles.filter((s) => s !== spr);
          }
          if (this.soundEngine) this.soundEngine.playOpen();
          const pos = this._tileCenter(ev.x, ev.y);
          this._spawnBurst(pos.x, pos.y, 0xd8a86a, 14);
          this._floatingText(pos.x, pos.y, "Мост!", "#f6e7c8");
          await this._wait(320);
        } else if (ev.type === "cast") {
          this._setHeroPose("cast", this.heroFacing);
          if (this.soundEngine) this.soundEngine.playUnshield();
          const spellColors = { light: 0xfff19c, silver: 0xcfe8ff, fire: 0xff6b35, heal: 0x6ee097, shield: 0x88c9e8 };
          const col = spellColors[ev.spell] || 0xb892ff;
          const pos = this._tileCenter(ev.target_x ?? ev.x, ev.target_y ?? ev.y);
          this._spawnBurst(pos.x, pos.y, col, 22);
          this._floatingText(pos.x, pos.y, `✨ ${ev.spell}!`, "#fff19c");
          await this._wait(380);
        } else if (ev.type === "take") {
          const obj = this.itemSprites.get(ev.item_id);
          if (obj) {
            obj.spr.setVisible(false);
            obj.shadow.setVisible(false);
          }
          if (this.soundEngine) this.soundEngine.playPickup();
          const pos = this._tileCenter(ev.x, ev.y);
          this._spawnBurst(pos.x, pos.y, 0xf2c96b, 14);
          this._floatingText(pos.x, pos.y, "+ " + ev.name, "#ffe69e");
          await this._wait(420);
        } else if (ev.type === "heal") {
          const pos = this._tileCenter(ev.x, ev.y);
          this._spawnBurst(pos.x, pos.y, 0x6ee097, 14);
          if (ev.amount > 0) this._floatingText(pos.x, pos.y, `+${ev.amount} HP`, "#6ee097");
          await this._wait(300);
        } else if (ev.type === "open_chest") {
          const obj = this.chestSprites.get(ev.chest_id);
          if (obj) obj.spr.setTexture("chest_open");
          if (this.soundEngine) this.soundEngine.playOpen();
          const pos = this._tileCenter(ev.x, ev.y);
          this._spawnBurst(pos.x, pos.y, 0xf2c96b, 18);
          if (ev.loot_name) this._floatingText(pos.x, pos.y, "+ " + ev.loot_name, "#ffd972");
          await this._wait(520);
        } else if (ev.type === "open_door") {
          const spr = this.doorSprites.get(ev.door_id);
          if (spr) spr.setTexture("door_open");
          if (this.soundEngine) this.soundEngine.playOpen();
          const pos = this._tileCenter(ev.x, ev.y);
          this._spawnBurst(pos.x, pos.y, 0xd8c298, 16);
          this._floatingText(pos.x, pos.y, "Открыто!", "#f6e7c8");
          await this._wait(450);
        } else if (ev.type === "unshield") {
          const obj = this.enemySprites.get(ev.enemy_id);
          if (obj && obj.shieldRing) {
            obj.shieldRing.setVisible(false);
          }
          if (this.soundEngine) this.soundEngine.playUnshield();
          const pos = this._tileCenter(ev.x, ev.y);
          this._spawnBurst(pos.x, pos.y, 0xc4b5fd, 24);
          this._floatingText(pos.x, pos.y, "Печать снята!", "#e9d5ff");
          this.cameras.main.shake(220, 0.008);
          await this._wait(620);
        } else if (ev.type === "attack") {
          const attackDir = this._directionBetween(ev.x, ev.y, ev.target_x, ev.target_y);
          this._setHeroPose("attack", attackDir);
          const ox = this.heroSprite.x;
          const oy = this.heroSprite.y;
          const target = this._tileCenter(ev.target_x, ev.target_y);
          const lx = ox + (target.x - ox) * 0.35;
          const ly = oy + (target.y - oy) * 0.35;

          await new Promise((resolve) => {
            this.tweens.add({
              targets: this.heroSprite,
              x: lx,
              y: ly,
              duration: 120,
              yoyo: true,
              onComplete: resolve
            });
          });

          if (ev.blocked) {
            if (this.soundEngine) this.soundEngine.playShieldBlock();
            this._spawnBurst(target.x, target.y, 0xc4b5fd, 10);
            this._floatingText(target.x, target.y, "Заблокировано!", "#d8b4fe");
          } else {
            if (this.soundEngine) this.soundEngine.playAttack();
            this._spawnBurst(target.x, target.y, 0xff7b6b, 12);
            this._floatingText(target.x, target.y, `-${ev.damage}`, "#ff8e86");
            const obj = this.enemySprites.get(ev.enemy_id);
            if (obj) {
              obj.spr.setTint(0xff6666);
              obj.hpBar.width = 36 * Math.max(0, ev.enemy_hp / ev.enemy_max_hp);
              this.time.delayedCall(150, () => obj.spr.clearTint());
            }
          }
          await this._wait(260);
        } else if (ev.type === "enemy_attack") {
          if (this.soundEngine) this.soundEngine.playHurt();
          const target = this._tileCenter(ev.target_x, ev.target_y);
          this.heroSprite.setTint(0xff6b6b);
          this._floatingText(target.x, target.y, `-${ev.damage} HP`, "#ff9e86");
          this.cameras.main.shake(120, 0.004);
          await this._wait(240);
          this.heroSprite.clearTint();
        } else if (ev.type === "defeat") {
          const obj = this.enemySprites.get(ev.enemy_id);
          const pos = this._tileCenter(ev.x, ev.y);
          if (obj) {
            obj.spr.setVisible(false);
            obj.shadow.setVisible(false);
            obj.hpBg.setVisible(false);
            obj.hpBar.setVisible(false);
            if (obj.shieldRing) obj.shieldRing.setVisible(false);
          }
          this._spawnBurst(pos.x, pos.y, ev.is_boss ? 0xf2c96b : 0xb892ff, ev.is_boss ? 32 : 18);
          this._floatingText(pos.x, pos.y, "Побеждён!", "#ffd972");
          if (ev.is_boss) {
            this.cameras.main.shake(380, 0.012);
          }
          await this._wait(500);
        } else if (ev.type === "reveal_item") {
          const obj = this.itemSprites.get(ev.item_id);
          if (obj) {
            obj.spr.setVisible(true);
            obj.shadow.setVisible(true);
            const pos = this._tileCenter(ev.x, ev.y);
            this._spawnBurst(pos.x, pos.y, 0xfff19c, 20);
          }
          await this._wait(350);
        } else if (ev.type === "upgrade_outfit") {
          this.worldState.hero.outfit = ev.outfit;
          if (this.heroAura) this.heroAura.setVisible(ev.outfit === "awakened");
          this._setHeroPose("victory", "down");
          this._spawnBurst(this.heroSprite.x, this.heroSprite.y, 0xf2c96b, 26);
          await this._wait(600);
        } else if (ev.type === "upgrade_attack") {
          this.worldState.hero.attack = ev.new_attack;
          if (this.soundEngine) this.soundEngine.playUnshield();
          this._spawnBurst(this.heroSprite.x, this.heroSprite.y, 0xf2c96b, 26);
          this._floatingText(this.heroSprite.x, this.heroSprite.y - 12, `+${ev.bonus} Атака!`, "#ffd972");
          await this._wait(650);
        } else if (ev.type === "restore_color") {
          this.worldState.color_restored = true;
          this._applyColorState(true);
          if (this.soundEngine) this.soundEngine.playBossVictory();
          this._spawnBurst(this.heroSprite.x, this.heroSprite.y, 0xfff19c, 36);
          this._floatingText(this.heroSprite.x, this.heroSprite.y - 12, "Земля ожила!", "#fff19c");
          await this._wait(900);
        }
      }
    } finally {
      this.isPlayingEvents = false;
      this._setHeroPose("idle", this.heroFacing);
    }
  }
}
