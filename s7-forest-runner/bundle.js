var __modurl=new URL("bundle.js",document.baseURI).href;

// ../../../../../../home/user/browser-games-3/s7-forest-runner/mechanics.js
var GameScene = class extends Phaser.Scene {
  constructor() {
    super("GameScene");
    Object.getOwnPropertyNames(Object.getPrototypeOf(this)).forEach((fn) => {
      if (typeof this[fn] === "function") {
        this[fn] = this[fn].bind(this);
      }
    });
    this.player = null;
    this.gameStarted = false;
    this.platforms = null;
    this.burningRocks = null;
    this.branches = null;
    this.eagles = null;
    this.bluePowers = null;
    this.spellBooks = null;
    this.lastPlatformX = 0;
    this.lastRockX = -Infinity;
    this.healthBar = null;
    this.powerBar = null;
    this.scoreText = null;
    this.healthIcon = null;
    this.powerIcon = null;
    this.scoreIcon = null;
    this.score = 0;
    this.health = 6;
    this.power = 0;
    this.gameOver = false;
    this.gameSpeed = 500;
    this.targetGameSpeed = 300;
    this.cursors = null;
    this.obstacleTimer = null;
  }
  preload() {
    const basePath = __modurl.substring(
      0,
      __modurl.lastIndexOf("/")
    );
    this.load.json("levelConfig", `${basePath}/config.json`);
    this.load.once("filecomplete-json-levelConfig", () => {
      const cfg = this.cache.json.get("levelConfig");
      this.mechanics = cfg.mechanics || {};
      const sheets = cfg.sheets || {};
      const heroData = sheets.hero || {};
      const rawMain = new URLSearchParams(window.location.search).get("main") || "";
      const cleanMain = rawMain.replace(/^"|"$/g, "");
      const sheetUrl = cleanMain || heroData.url || `${basePath}/assets/eve_spritesheet.png`;
      const frameW = heroData.frameWidth || 103;
      const frameH = heroData.frameHeight || 142;
      this.load.spritesheet("player", sheetUrl, {
        frameWidth: frameW,
        frameHeight: frameH
      });
      if (cfg.spritesheets) {
        for (const [key, sheet] of Object.entries(cfg.spritesheets)) {
          this.load.spritesheet(key, sheet.path, {
            frameWidth: sheet.frameWidth,
            frameHeight: sheet.frameHeight
          });
        }
      }
      if (cfg.images1) {
        for (const [key, url] of Object.entries(cfg.images1)) {
          this.load.image(key, `${basePath}/${url}`);
        }
      }
      if (cfg.images2) {
        for (const [key, url] of Object.entries(cfg.images2)) {
          this.load.image(key, `${basePath}/${url}`);
        }
      }
      if (cfg.ui) {
        for (const [key, url] of Object.entries(cfg.ui)) {
          this.load.image(key, `${basePath}/${url}`);
        }
      }
      if (cfg.audio) {
        for (const [key, url] of Object.entries(cfg.audio)) {
          this.load.audio(key, `${basePath}/${url}`);
        }
      }
      this.load.audio(
        "background_music",
        // adjust path as needed
        `${basePath}/assets/background_music.mp3`
      );
      this.load.start();
    });
  }
  create() {
    const cfg = this.cache.json.get("levelConfig");
    this.mechanics = cfg.mechanics;
    if (cfg.orientation?.frame === "landscape" && screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("landscape-primary").catch((err) => console.warn("Orientation lock failed:", err));
    }
    this.gameSpeed = this.mechanics.gameSpeed;
    this.targetGameSpeed = this.mechanics.targetGameSpeed;
    this.health = this.mechanics.initialHealth;
    this.power = this.mechanics.initialPower;
    const music = this.sound.add("background_music", {
      loop: true
    });
    music.play();
    this.showStartScreen();
  }
  showStartScreen() {
    const centerX = this.sys.cameras.main.width / 2;
    const centerY = this.sys.cameras.main.height / 2;
    this.startOverlay = this.add.container(centerX, centerY).setScrollFactor(0);
    const bg = this.add.image(0, -100, "htp").setDepth(10).setScale(1).setOrigin(0.5);
    const title = this.add.text(-180, -390, "How to Play", { font: "bold 70px Outfit", color: "#fff" }).setDepth(11).setOrigin(0.5, -1);
    const rock = this.add.image(centerX + 135, centerY - 100, "burning-rock").setScale(0.3).setDepth(13).setOrigin(0.5);
    const eagle = this.add.image(centerX + 235, centerY - 100, "enemy").setScale(0.3).setDepth(13).setOrigin(0.5);
    const desc = this.add.text(-5, -120, "Avoid obstacles like        ,      .\nSwipe up to jump, swipe twice for\nan extra bounce", {
      font: "60px Outfit",
      color: "#fff",
      align: "left"
    }).setOrigin(0.5, 0);
    const startBtn = this.add.image(0, 260, "play_game").setInteractive().setScale(1).setDepth(14);
    startBtn.on("pointerdown", () => {
      this.input.on("pointerup", () => {
        if (this.scale.fullscreen.available) {
          this.scale.startFullscreen();
        }
      });
      this.startOverlay.destroy();
      rock.destroy();
      eagle.destroy();
      this.gameStartScreen();
    });
    this.startOverlay.add([bg, title, desc, startBtn]);
  }
  endGame() {
    this.gameOver = true;
    this.physics.pause();
    this.burningRocks.clear(true, true);
    this.eagles.clear(true, true);
    const centerX = this.sys.cameras.main.scrollX + this.sys.cameras.main.width / 2;
    const centerY = this.sys.cameras.main.height / 2;
    const overlay = this.add.container(centerX, centerY);
    const bg = this.add.image(0, -90, "game_over").setOrigin(0.5).setDepth(30);
    const btn = this.add.image(0, 120, "replay_level").setInteractive().setScale(1).setDepth(35);
    btn.on("pointerdown", () => {
      this.scene.restart();
    });
    overlay.add([bg, btn]);
  }
  showLevelComplete() {
    this.physics.pause();
    const centerX = this.sys.cameras.main.scrollX + this.sys.cameras.main.width / 2;
    const centerY = this.sys.cameras.main.height / 2;
    const overlay = this.add.container(centerX, centerY);
    this.burningRocks.clear(true, true);
    this.eagles.clear(true, true);
    const bg = this.add.image(0, -70, "level_complete").setDepth(25);
    const replayBtn = this.add.image(-230, 150, "replay").setInteractive().setScale(1).setDepth(46);
    const nextBtn = this.add.image(230, 150, "next").setInteractive().setDepth(46);
    replayBtn.on("pointerdown", () => {
      this.scene.restart();
    });
    nextBtn.on("pointerdown", () => {
      this.notifyParent("sceneComplete", { result: "win" });
      console.log("sceneComplete");
    });
    overlay.add([bg, replayBtn, nextBtn]);
  }
  gameStartScreen() {
    this.bg1 = this.add.tileSprite(0, 0, this.sys.game.config.width, this.sys.game.config.height, "background").setOrigin(0, 0).setScrollFactor(0);
    this.jumpSound = this.sound.add("jump");
    this.collectSound = this.sound.add("collect");
    this.collisionSound = this.sound.add("collision");
    this.birdHitSound = this.sound.add("bird_hit");
    this.score = 0;
    this.health = this.mechanics.initialHealth;
    this.power = this.mechanics.initialPower;
    this.gameOver = false;
    this.gameSpeed = this.mechanics.gameSpeed;
    this.targetGameSpeed = this.mechanics.targetGameSpeed;
    this.canDoubleJump = false;
    this.hasDoubleJumped = false;
    this.wasInAir = false;
    this.input.on("pointerdown", (pointer) => {
      if (this.player.body.touching.down) {
        this.jumpSound.play();
        this.player.setVelocityY(-800);
        this.player.anims.play("jump", true);
        this.canDoubleJump = true;
        this.hasDoubleJumped = false;
        this.sys.cameras.main.shake(100, 3e-3);
      } else if (!this.player.body.touching.down && this.canDoubleJump && !this.hasDoubleJumped) {
        this.jumpSound.play();
        this.player.setVelocityY(-750);
        this.player.anims.play("jump", true);
        this.hasDoubleJumped = true;
        this.canDoubleJump = false;
        this.sys.cameras.main.shake(150, 4e-3);
      }
    });
    this.input.on("pointerup", (pointer) => {
    });
    this.platforms = this.physics.add.group();
    this.burningRocks = this.physics.add.group();
    this.branches = this.physics.add.group();
    this.eagles = this.physics.add.group();
    this.bluePowers = this.physics.add.group();
    this.spellBooks = this.physics.add.group();
    this.longPlatform = this.physics.add.staticGroup();
    this.lastPlatformX = 0;
    for (let i = 0; i < 5; i++) {
      const platform = this.longPlatform.create(i * 400, this.sys.game.config.height, "platform-long").setOrigin(0, 1).setImmovable(true).refreshBody();
      this.lastPlatformX = Math.max(this.lastPlatformX, platform.x + platform.width);
    }
    this.longPlatform.children.iterate((plat) => {
      const bladeHeight = 120;
      plat.body.setSize(plat.displayWidth, plat.displayHeight - bladeHeight).setOffset(0, bladeHeight);
    });
    const groundTile = this.longPlatform.getChildren()[0];
    const samplePlat = this.longPlatform.getChildren()[0];
    const groundTopY = this.sys.game.config.height - samplePlat.displayHeight;
    this.groundTopY = groundTopY;
    this.player = this.physics.add.sprite(100, groundTopY, "player").setOrigin(0.5, 1).setScale(2.5).setDepth(5);
    this.player.body.setSize(50, 130).setOffset(25, 20);
    this.player.setBounce(0.1);
    this.player.setCollideWorldBounds(false);
    this.sys.cameras.main.setBounds(0, 0, Number.MAX_SAFE_INTEGER, this.sys.game.config.height);
    this.anims.create({
      key: "run",
      frames: [
        { key: "player", frame: 3 },
        { key: "player", frame: 2 },
        { key: "player", frame: 0 }
      ],
      frameRate: 7,
      // Increased frame rate for smoother animation
      repeat: -1
    });
    this.anims.create({
      key: "land",
      frames: [
        { key: "player", frame: 1 },
        { key: "player", frame: 1 }
      ],
      frameRate: 20,
      repeat: 0
    });
    this.anims.create({
      key: "jump",
      frames: [
        { key: "player", frame: 3 },
        { key: "player", frame: 2 },
        { key: "player", frame: 0 }
      ],
      frameRate: 10,
      repeat: 0
    });
    this.anims.create({
      key: "slide",
      frames: [{ key: "player", frame: 10 }],
      frameRate: 1,
      repeat: 0
    });
    this.healthBar = this.add.image(420, 80, "red-bar-full").setScrollFactor(0);
    this.powerBar = this.add.image(this.sys.game.config.width - 400, 80, "blue-bar-empty").setScrollFactor(0);
    this.cursors = this.input.keyboard.createCursorKeys();
    this.physics.add.collider(this.player, this.platforms, null, function(player, platform) {
      return player.body.velocity.y >= 0;
    }, this);
    this.physics.add.collider(this.player, this.longPlatform, null, function(player, platform) {
      return player.body.velocity.y >= 0 && !this.cursors.down.isDown;
    }, this);
    this.physics.add.collider(this.player, this.burningRocks, this.hitObstacle, null, this);
    this.physics.add.collider(this.player, this.branches, this.hitObstacle, null, this);
    this.physics.add.collider(this.player, this.eagles, this.hitObstacle, null, this);
    this.physics.add.overlap(this.player, this.bluePowers, this.collectPower, null, this);
    this.physics.add.overlap(this.player, this.spellBooks, this.collectSpellBook, null, this);
    this.spawnObstacle();
    this.score = 0;
    this.health = 6;
    this.power = 0;
    this.gameOver = false;
    this.isSliding = false;
    this.wasInAir = false;
    for (let i = 0; i < 3; i++) {
    }
    this.gameStarted = true;
  }
  update() {
    if (!this.gameStarted) {
      return;
    }
    if (this.gameOver) {
      return;
    }
    this.bg1.tilePositionX += this.gameSpeed / 120;
    this.sys.cameras.main.scrollX += this.gameSpeed / 120;
    this.player.x = this.sys.cameras.main.scrollX + 400;
    if (this.player.y > this.sys.game.config.height) {
      this.player.y = this.sys.game.config.height - 120;
      this.player.setVelocityY(0);
      this.player.body.setSize(50, 130);
      this.player.body.setOffset(25, 0);
    }
    if (this.player.x > this.lastPlatformX - 1920) {
      this.generateNewPlatform();
    }
    if (this.player.body.touching.down) {
      if (this.wasInAir) {
        this.wasInAir = false;
        this.sys.cameras.main.shake(100, 5e-3);
        this.player.anims.play("run", true);
        this.player.on("animationcomplete-land", () => {
          if (!this.isSliding && this.player.body.touching.down) {
            this.player.anims.play("run", true);
          }
        });
      } else if (!this.isSliding && !this.cursors.down.isDown) {
        this.player.anims.play("run", true);
      }
    } else {
      this.wasInAir = true;
    }
    const jumpKey = this.cursors.up.isDown || this.input.keyboard.addKey("SPACE").isDown;
    if (jumpKey && this.player.body.touching.down) {
      this.jumpSound.play();
      this.player.setVelocityY(-700);
      this.player.anims.play("jump", true);
      this.canDoubleJump = true;
      this.hasDoubleJumped = false;
      this.sys.cameras.main.shake(100, 3e-3);
    } else if (jumpKey && !this.player.body.touching.down && this.canDoubleJump && !this.hasDoubleJumped) {
      this.jumpSound.play();
      this.player.setVelocityY(this.mechanics.playerDoubleJumpVelocity);
      this.player.anims.play("jump", true);
      this.hasDoubleJumped = true;
      this.canDoubleJump = false;
      this.sys.cameras.main.shake(150, 4e-3);
    }
    if (this.player.body.touching.down) {
      if (this.wasInAir) {
        this.canDoubleJump = false;
        this.hasDoubleJumped = false;
      }
    }
    this.player.body.setSize(50, 130);
    this.player.body.setOffset(25, 20);
    this.score += 1;
    if (this.score % 100 === 0 && this.score > 0) {
      this.targetGameSpeed = Math.min(500, this.gameSpeed + 20);
    }
    if (this.gameSpeed < this.targetGameSpeed) {
      this.gameSpeed += 0.5;
    } else if (this.gameSpeed > this.targetGameSpeed) {
    }
    this.moveGroup(this.burningRocks);
    this.moveGroup(this.branches);
    this.moveGroup(this.eagles);
    this.moveGroup(this.platforms);
    this.moveGroup(this.bluePowers);
    if (this.powerGlow) {
      this.powerGlow.x = this.player.x;
      this.powerGlow.y = this.player.y;
    }
    this.bluePowers.getChildren().forEach((powerOrb) => {
      if (powerOrb.glow) {
        powerOrb.glow.x = powerOrb.x;
        powerOrb.glow.y = powerOrb.y;
      }
    });
    this.spellBooks.getChildren().forEach((book) => {
      if (book.glow) {
        book.glow.x = book.x;
        book.glow.y = book.y;
      }
    });
  }
  notifyParent(type, data) {
    if (window.parent !== window) {
      window.parent.postMessage({ type, ...data }, "*");
    }
  }
  moveGroup(group) {
    group.getChildren().forEach((item) => {
      if (!this.sys.tweens.getTweensOf(item).length) {
        const deltaFactor = this.game.loop.delta / 16.666;
        if (group !== this.burningRocks) {
          const speedFactor = 60;
          const targetX = item.x - this.gameSpeed / speedFactor * deltaFactor;
          item.x = Phaser.Math.Linear(item.x, targetX, 0.8);
        }
      }
      if (item.x < this.sys.cameras.main.scrollX - item.width) {
        if (item.glow) {
          item.glow.destroy();
        }
        item.destroy();
      }
      if (item.x > this.sys.cameras.main.scrollX + this.sys.game.config.width + 1e3) {
        if (item.glow) {
          item.glow.destroy();
        }
        item.destroy();
      }
    });
  }
  spawnObstacle() {
    if (this.gameOver) return;
    const obstacleType = Phaser.Math.Between(1, 2);
    let obstacle;
    const cameraRight = this.sys.cameras.main.scrollX + this.sys.game.config.width;
    const baseOffset = Phaser.Math.Between(500, 900);
    let spawnX = cameraRight + baseOffset;
    let spawnY = this.sys.game.config.height - 120;
    const minGap = 500;
    spawnX = Math.max(spawnX, this.lastRockX + minGap);
    let attempts = 0;
    const maxAttempts = 8;
    while (this.checkOverlap(spawnX, spawnY, 300) && attempts < maxAttempts) {
      spawnX += 250;
      attempts++;
    }
    this.lastRockX = spawnX;
    switch (obstacleType) {
      case 1:
        obstacle = this.burningRocks.create(spawnX, this.sys.game.config.height - 120, "burning-rock").setDepth(8);
        obstacle.setScale(1);
        obstacle.setSize(150, 230);
        break;
      case 2:
        obstacle = this.eagles.create(spawnX, this.sys.game.config.height - 300, "enemy").setDepth(8).setScale(1);
        break;
    }
    obstacle.setImmovable(true);
    obstacle.setOrigin(0, 1);
    obstacle.body.setAllowGravity(false);
    if (Phaser.Math.Between(1, 50) <= 2) {
      this.spawnBluePower();
    }
    if (this.score > 1e3 && Phaser.Math.Between(1, 100) <= 50) {
      this.spawnSpellBook();
    }
  }
  spawnFloatingPlatform() {
    const platformType = Phaser.Math.Between(0, 1);
    const platformY = Phaser.Math.Between(this.sys.game.config.height - 300, this.sys.game.config.height - 180);
    const platformX = Phaser.Math.Between(
      this.sys.cameras.main.scrollX + this.sys.game.config.width / 2,
      this.sys.cameras.main.scrollX + this.sys.game.config.width
    );
    if (this.checkOverlap(platformX, platformY, 200)) {
      return;
    }
    const platform = this.platforms.create(
      platformX,
      platformY,
      "platform-float" + platformType
    );
    platform.setImmovable(true);
    platform.setOrigin(0, 1);
    platform.body.setAllowGravity(false);
    const platformHeight = 20;
    platform.body.setSize(platform.width, platformHeight);
    platform.body.setOffset(0, platform.height - platformHeight);
    platform.refreshBody();
    const powerOrb = this.bluePowers.create(platformX + platform.width / 2, platformY - 50, "blue-power");
    const glow = this.add.image(powerOrb.x, powerOrb.y, "blue-glow");
    glow.setAlpha(0.7);
    powerOrb.glow = glow;
    powerOrb.setImmovable(true);
    powerOrb.body.setAllowGravity(false);
  }
  // Helper function to check if a new object would overlap with existing objects
  checkOverlap(x, y, minDistance) {
    const safeDistance = minDistance * 1.5;
    if (this.burningRocks.getChildren().some((rock) => Math.abs(rock.x - x) < safeDistance && Math.abs(rock.y - y) < 150)) {
      return true;
    }
    if (this.branches.getChildren().some((branch) => Math.abs(branch.x - x) < safeDistance && Math.abs(branch.y - y) < 150)) {
      return true;
    }
    if (this.eagles.getChildren().some((eagle) => Math.abs(eagle.x - x) < safeDistance && Math.abs(eagle.y - y) < 150)) {
      return true;
    }
    if (this.bluePowers.getChildren().some((power) => Math.abs(power.x - x) < safeDistance && Math.abs(power.y - y) < 100)) {
      return true;
    }
    if (this.spellBooks.getChildren().some((book) => Math.abs(book.x - x) < safeDistance && Math.abs(book.y - y) < 100)) {
      return true;
    }
    if (this.platforms.getChildren().some((platform) => Math.abs(platform.x - x) < safeDistance && Math.abs(platform.y - y) < 150)) {
      return true;
    }
    return false;
  }
  spawnBluePower() {
    const powerY = this.groundTopY - Phaser.Math.Between(20, 60);
    const powerX = this.sys.cameras.main.scrollX + this.sys.game.config.width;
    if (this.bluePowers.getChildren().some((o) => Math.abs(o.x - powerX) < 200)) {
      return;
    }
    const powerOrb = this.bluePowers.create(powerX, powerY, "blue-power");
    const glow = this.add.image(powerOrb.x, powerOrb.y, "blue-glow");
    glow.setAlpha(0.7);
    powerOrb.glow = glow;
    powerOrb.setImmovable(true);
    powerOrb.body.setAllowGravity(false);
  }
  collectPower(player, powerOrb) {
    const orbX = powerOrb.x;
    const orbY = powerOrb.y;
    if (powerOrb.glow) {
      powerOrb.glow.destroy();
    }
    this.collectSound.play();
    powerOrb.destroy();
    this.power++;
    if (this.power <= 3) {
      this.powerBar.setTexture("blue-bar-" + (this.power === 1 ? "half" : "full"));
    }
    this.sys.cameras.main.shake(100, 2e-3);
    if (this.power >= 3) {
      this.activatePowerMode();
    }
  }
  activatePowerMode() {
    this.power = 0;
    this.powerBar.setTexture("blue-bar-empty");
    this.isInvulnerable = true;
    this.originalGameSpeed = this.gameSpeed;
    this.gameSpeed += 100;
    this.targetGameSpeed = this.gameSpeed;
    this.player.setTint(65535);
    this.powerGlow = this.add.image(this.player.x, this.player.y, "blue-glow");
    this.powerGlow.setAlpha(0.7);
    this.powerGlow.setScale(2);
    this.sys.cameras.main.shake(200, 5e-3);
    this.powerModeTimer = this.time.delayedCall(
      this.mechanics.powerModeDuration,
      this.deactivatePowerMode,
      [],
      this
    );
  }
  deactivatePowerMode() {
    this.isInvulnerable = false;
    this.targetGameSpeed = this.originalGameSpeed;
    this.player.clearTint();
    if (this.powerGlow) {
      this.powerGlow.destroy();
    }
    if (this.powerTrailEmitter) {
      this.powerTrailEmitter.stop();
      this.time.delayedCall(500, () => {
        this.powerTrailEmitter.destroy();
      });
    }
  }
  spawnSpellBook() {
    const cameraRight = this.sys.cameras.main.scrollX + this.sys.game.config.width;
    const bookY = this.groundTopY - Phaser.Math.Between(30, 80);
    const bookX = cameraRight + Phaser.Math.Between(100, 400);
    if (this.burningRocks.getChildren().some((r) => Math.abs(r.x - bookX) < 300)) return;
    if (this.spellBooks.getChildren().some((b) => Math.abs(b.x - bookX) < 300)) return;
    if (this.bluePowers.getChildren().some((o) => Math.abs(o.x - bookX) < 300)) return;
    const spellBook = this.spellBooks.create(bookX, bookY, "spellbook").setDepth(25).setScale(1).setImmovable(true);
    spellBook.body.setAllowGravity(false);
    const glow = this.add.image(bookX, bookY, "book-glow").setDepth(24).setAlpha(0.7);
    spellBook.glow = glow;
    console.log("Spawned spell book at", bookX, bookY);
  }
  collectSpellBook(player, book) {
    if (book.glow) {
      book.glow.destroy();
    }
    book.destroy();
    this.collectSound.play();
    this.score += 100;
    this.time.delayedCall(300, () => {
    });
    this.reachGoal();
  }
  // Removed updateScore method as we're updating the score in the update method
  hitObstacle(player, obstacle) {
    if (this.gameOver)
      return;
    if (this.isInvulnerable) {
      this.time.delayedCall(300, () => {
        this.time.delayedCall(500, () => {
        });
      });
      obstacle.destroy();
      return;
    }
    if (obstacle.texture.key === "enemy") {
      this.birdHitSound.play();
    } else {
      this.collisionSound.play();
    }
    this.health--;
    if (this.health > 0) {
      this.player.setTint(16711680);
      this.healthBar.setTexture("red-bar-" + this.health);
      this.time.delayedCall(300, () => {
        this.player.clearTint();
      });
      obstacle.destroy();
      this.player.alpha = 0.5;
      this.time.delayedCall(1500, () => {
        this.player.alpha = 1;
      });
    } else {
      this.endGame();
    }
  }
  reachGoal(player, spellBook) {
    this.physics.pause();
    this.gameOver = true;
    this.showLevelComplete();
    this.input.keyboard.once("keydown-SPACE", () => {
      this.scene.restart();
    });
  }
  generateNewPlatform() {
    const spawnX = this.lastPlatformX - 50;
    const platform = this.longPlatform.create(spawnX, this.sys.game.config.height, "platform-long").setOrigin(0, 1).setImmovable(true).refreshBody();
    this.lastPlatformX = spawnX + platform.width;
    this.longPlatform.children.iterate((plat) => {
      const bladeHeight = 120;
      plat.body.setSize(plat.displayWidth, plat.displayHeight - bladeHeight).setOffset(0, bladeHeight);
    });
    const obstacleCount = Phaser.Math.Between(1, 1);
    const minGap = 220;
    const usedXPositions = [];
    for (let i = 0; i < obstacleCount; i++) {
      let attempts = 0;
      let validX = null;
      while (attempts < 10) {
        const offsetX = Phaser.Math.Between(50, platform.width - 100);
        const tryX = spawnX + offsetX;
        const isTooClose = usedXPositions.some((x) => Math.abs(x - tryX) < minGap);
        if (!isTooClose) {
          validX = tryX;
          usedXPositions.push(tryX);
          break;
        }
        attempts++;
      }
      if (validX !== null) {
        const obstacleType = Phaser.Math.Between(1, 2);
        if (obstacleType === 1) {
          const rock = this.burningRocks.create(validX, this.sys.game.config.height - 120, "burning-rock");
          rock.setOrigin(0, 1).setImmovable(true).setDepth(8).setScale(1).body.setAllowGravity(false).setSize(150, 230);
        } else {
          const eagleY = this.sys.game.config.height - Phaser.Math.Between(250, 300);
          const eagle = this.eagles.create(validX, eagleY, "enemy").setDepth(8).setOrigin(0, 1).setScale(1).setImmovable(true);
          eagle.body.setAllowGravity(false);
        }
      }
    }
    if (Phaser.Math.Between(1, 4) === 1) {
      const orbX = spawnX + Phaser.Math.Between(50, platform.width - 50);
      const orbY = this.groundTopY - Phaser.Math.Between(100, 200);
      const powerOrb = this.bluePowers.create(orbX, orbY, "blue-power");
      const glow = this.add.image(orbX, orbY, "blue-glow").setAlpha(0.7).setDepth(8);
      powerOrb.glow = glow;
      powerOrb.setImmovable(true).body.setAllowGravity(false);
    }
    if (this.score > 3e3 && Phaser.Math.Between(1, 100) <= 50) {
      console.log("Spawning spell book");
      this.spawnSpellBook();
    }
  }
};

// ../../../../../../home/user/browser-games-3/s7-forest-runner/_inline0.js
var payload = JSON.stringify({ type: "orientation", value: "landscape" });
if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
  window.ReactNativeWebView.postMessage(payload);
} else if (window.parent) {
  window.parent.postMessage(payload, "*");
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 1920,
  height: 1080,
  parent: "game",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    parent: "game-container"
  },
  physics: {
    default: "arcade",
    arcade: { gravity: { y: 1e3 } }
  },
  scene: GameScene
});
