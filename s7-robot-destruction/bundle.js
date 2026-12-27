var __modurl=new URL("bundle.js",document.baseURI).href;

// ../../../../../../home/user/browser-games-3/s7-robot-destruction/mechanics.js
var SCREEN_WIDTH = 1920;
var SCREEN_HEIGHT = 1080;
var GamePlayScene = class extends Phaser.Scene {
  constructor() {
    super("GamePlayScene");
  }
  preload() {
    const basePath = __modurl.substring(
      0,
      __modurl.lastIndexOf("/")
    );
    const cfg = this.load.json("levelConfig", `${basePath}/config.json`);
    this.load.once("filecomplete-json-levelConfig", () => {
      const cfg2 = this.cache.json.get("levelConfig");
      const sheets = cfg2.sheets || {};
      const heroData = sheets.hero || {};
      const rawMain = new URLSearchParams(window.location.search).get("main") || "";
      const cleanMain = rawMain.replace(/^"|"$/g, "");
      const sheetUrl = cleanMain || heroData.url || `${basePath}/assets/hero.png`;
      const frameW = heroData.frameWidth || 103;
      const frameH = heroData.frameHeight || 142;
      this.load.spritesheet("hero", sheetUrl, {
        frameWidth: frameW,
        frameHeight: frameH
      });
      if (cfg2.spritesheets) {
        for (const [key, sheet] of Object.entries(cfg2.spritesheets)) {
          this.load.spritesheet(key, sheet.path, {
            frameWidth: sheet.frameWidth,
            frameHeight: sheet.frameHeight
          });
        }
      }
      if (cfg2.images1) {
        for (const [key, url] of Object.entries(cfg2.images1)) {
          this.load.image(key, `${basePath}/${url}`);
        }
      }
      if (cfg2.images2) {
        for (const [key, url] of Object.entries(cfg2.images2)) {
          this.load.image(key, `${basePath}/${url}`);
        }
      }
      if (cfg2.ui) {
        for (const [key, url] of Object.entries(cfg2.ui)) {
          this.load.image(key, `${basePath}/${url}`);
        }
      }
      if (cfg2.audio) {
        for (const [key, url] of Object.entries(cfg2.audio)) {
          if (!url) continue;
          let finalUrl = url;
          if (!/^https?:\/\//i.test(url) && !url.startsWith("//")) {
            finalUrl = `${basePath}/${url}`;
          }
          this.load.audio(key, finalUrl);
        }
      }
      this.load.start();
    });
  }
  create() {
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("landscape-primary").catch((err) => console.warn("Orientation lock failed:", err));
    }
    this.physics.world.setBounds(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    this.physics.pause();
    this.mechanics = this.cache.json.get("levelConfig").mechanics || {};
    this.playerSpeed = this.mechanics.playerSpeed || 300;
    this.jumpForce = this.mechanics.jumpForce || 780;
    this.deactivationTime = this.mechanics.deactivationTime || 3;
    this.bulletDamage = this.mechanics.bulletDamage || 50;
    this.add.image(960, 540, "background");
    this.timerSound = this.sound.add("timer", { loop: true });
    this.overlay = this.add.rectangle(960, 540, SCREEN_WIDTH, SCREEN_HEIGHT, 0, 0.7).setDepth(10);
    this.htpBox = this.add.image(960, 500, "htpbox").setOrigin(0.5).setDepth(11);
    this.playBtn = this.add.image(960, 880, "playbtn").setOrigin(0.5).setInteractive().setDepth(11);
    this.htptxt = this.add.text(700, 310, "How to Play", {
      fontSize: "bold 70px",
      fontFamily: "outfit",
      backgroundColor: "#0D0D0D",
      color: "#ffffff"
    }).setDepth(12);
    this.htptxt1 = this.add.text(610, 480, "Dodge bullets fired by the\nrobots and deactivate\nthem from behind.", {
      fontSize: "60px",
      fontFamily: "outfit",
      lineSpacing: 8,
      backgroundColor: "#0D0D0D",
      color: "#ffffff"
    }).setDepth(12);
    this.playBtn.on("pointerdown", () => {
      if (this.scale.fullscreen.available && !this.scale.isFullscreen) {
        this.scale.startFullscreen();
      }
      this.bgm = this.sound.add("bgm", { loop: true });
      this.bgm.play();
      this.overlay.destroy();
      this.htpBox.destroy();
      this.htptxt.destroy();
      this.htptxt1.destroy();
      this.playBtn.destroy();
      startGame(this);
      this.physics.resume();
    });
  }
  update() {
    if (!this.hero || !this.hero.active) {
      return;
    }
    const speed = this.playerSpeed;
    let direction = 0;
    if (this.cursors.left.isDown) direction -= 1;
    if (this.cursors.right.isDown) direction += 1;
    if (this.joystickActive) direction += this.joystickDirection;
    if (direction < -0.3) {
      this.hero.setVelocityX(-speed);
      this.hero.setFlipX(true);
      this.hero.anims.play("walk", true);
    } else if (direction > 0.3) {
      this.hero.setVelocityX(speed);
      this.hero.setFlipX(false);
      this.hero.anims.play("walk", true);
    } else {
      this.hero.setVelocityX(0);
      this.hero.anims.stop();
    }
    if ((this.cursors.up.isDown || this.isJumpPressed) && this.hero.body.touching.down) {
      this.hero.setVelocityY(-this.jumpForce);
    }
    if (this.hero.standingPlatform) {
      const platform = this.hero.standingPlatform;
      const prevX = platform.prevX || platform.x;
      const deltaX = platform.x - prevX;
      this.hero.x += deltaX;
      platform.prevX = platform.x;
    }
    this.enemies.getChildren().forEach((enemy) => {
      if (!enemy.isDeactivated) {
        let isCollidingThisFrame = false;
        if (Phaser.Geom.Intersects.RectangleToRectangle(this.hero.body, enemy.body)) {
          const heroIsFromRight = this.hero.x > enemy.x;
          if (heroIsFromRight) {
            isCollidingThisFrame = true;
          }
        }
        if (isCollidingThisFrame && enemy.isDefusing) {
          enemy.isColliding = true;
          enemy.deactivationText.setPosition(enemy.x, enemy.y - 140);
          enemy.deactivationTextBg.setPosition(enemy.x, enemy.y - 140);
          enemy.defuseBar.setPosition(enemy.x, enemy.y - 30);
          if (!this.timerSound.isPlaying) {
            this.timerSound.play({ volume: 1.5 });
            this.bgm.setVolume(0.35);
          }
          if (!enemy.blinkTween) {
            enemy.blinkTween = this.tweens.add({
              targets: enemy,
              alpha: { from: 1, to: 0.3 },
              duration: 300,
              yoyo: true,
              repeat: -1
            });
          }
          const deltaTime = this.game.loop.delta / 1e3;
          enemy.defuseProgress = (enemy.defuseProgress || 0) + deltaTime;
          const remainingTime = Math.max(0, this.deactivationTime - enemy.defuseProgress);
          if (remainingTime <= 0) {
            deactivateEnemy(this, enemy);
            this.timerSound.stop();
            this.bgm.setVolume(1);
          } else {
            const displayTime = isNaN(remainingTime) ? this.deactivationTime : Math.ceil(remainingTime);
            enemy.deactivationText.setText(`Deactivating in: ${displayTime}`);
            enemy.defuseBar.setScale(remainingTime / this.deactivationTime, 1);
            const progressRatio = enemy.defuseProgress / this.deactivationTime;
            const r = Math.round(progressRatio * 255);
            const g = Math.round((1 - progressRatio) * 255);
            const color = (r << 16) + (g << 8);
            enemy.defuseBar.setFillStyle(color);
          }
        } else if (enemy.isColliding || enemy.isDefusing) {
          enemy.isColliding = false;
          enemy.isDefusing = false;
          enemy.defuseBar.setVisible(false);
          enemy.deactivationText.setVisible(false);
          enemy.deactivationTextBg.setVisible(false);
          enemy.defuseProgress = 0;
          this.timerSound.stop();
          if (enemy.blinkTween) {
            enemy.blinkTween.stop();
            enemy.blinkTween = null;
            enemy.setAlpha(1);
          }
        }
      }
    });
  }
};
function startGame(scene) {
  const levelData = scene.cache.json.get("levelConfig");
  scene.levelData = levelData;
  scene.input.addPointer(2);
  const jumpbtn = scene.add.image(1680, 850, "jump").setScale(0.8).setInteractive();
  scene.isJumpPressed = false;
  jumpbtn.on("pointerdown", () => {
    scene.isJumpPressed = true;
  });
  jumpbtn.on("pointerup", () => {
    scene.isJumpPressed = false;
  });
  jumpbtn.on("pointerout", () => {
    scene.isJumpPressed = false;
  });
  scene.joystickBase = scene.add.circle(150, 850, 120, "black", 0.65).setScrollFactor(0).setDepth(8);
  scene.joystickThumb = scene.add.circle(150, 850, 40, 13421772, 1).setScrollFactor(0).setDepth(9);
  scene.circle = scene.add.circle(150, 850, 70, 13421772, 0.8).setScrollFactor(0).setDepth(10);
  scene.joystickActive = false;
  scene.joystickDirection = 0;
  scene.joystickThumb.setInteractive({
    draggable: true,
    hitArea: new Phaser.Geom.Circle(0, 0, 700),
    // Increased hit area radius
    hitAreaCallback: Phaser.Geom.Circle.Contains
  });
  scene.input.setDraggable(scene.joystickThumb);
  scene.input.on("dragstart", (pointer, gameObject) => {
    scene.joystickActive = true;
  });
  scene.input.on("drag", (pointer, gameObject, dragX, dragY) => {
    const dx = dragX - scene.joystickBase.x;
    const dy = dragY - scene.joystickBase.y;
    const distance = Math.min(Math.sqrt(dx * dx + dy * dy), 50);
    const angle = Math.atan2(dy, dx);
    const newX = scene.joystickBase.x + distance * Math.cos(angle);
    const newY = scene.joystickBase.y + distance * Math.sin(angle);
    scene.joystickThumb.setPosition(newX, newY);
    scene.joystickDirection = Math.cos(angle);
  });
  scene.input.on("dragend", () => {
    scene.joystickThumb.setPosition(scene.joystickBase.x, scene.joystickBase.y);
    scene.joystickActive = false;
    scene.joystickDirection = 0;
  });
  scene.platforms = scene.physics.add.staticGroup();
  scene.platforms.add(scene.add.image(800, 1080, "platform").setScale(8, 1));
  scene.platforms.add(scene.add.image(700, 530, "platform"));
  scene.platforms.add(scene.add.image(70, 750, "platform"));
  scene.platforms.add(scene.add.image(1400, 350, "platform"));
  scene.platforms.add(scene.add.image(1834, 600, "platform").setScale(0.5, 1));
  const platform1 = scene.physics.add.staticImage(1500, 850, "platform").setScale(0.5, 1);
  const platform2 = scene.physics.add.staticImage(1100, 750, "platform").setScale(0.5, 1);
  scene.platforms.add(platform1);
  scene.platforms.add(platform2);
  scene.tweens.add({
    targets: platform1,
    x: { from: 1500, to: 1400 },
    duration: 3e3,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut",
    onUpdate: () => {
      platform1.refreshBody();
    }
  });
  scene.tweens.add({
    targets: platform2,
    x: { from: 1100, to: 1200 },
    duration: 3e3,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut",
    onUpdate: () => {
      platform2.refreshBody();
    }
  });
  scene.hero = scene.physics.add.sprite(140, 500, "hero").setScale(1.25);
  scene.hero.setBounce(0.2);
  scene.hero.setCollideWorldBounds(true);
  scene.hero.hp = 200;
  scene.hero.setOffset(50, 1);
  scene.hero.setSize(50, 130);
  scene.hero.standingPlatform = null;
  scene.hpImage = scene.add.image(320, 70, "hp1").setOrigin(0.5).setScrollFactor(0);
  scene.enemies = scene.physics.add.staticGroup();
  scene.enemies.add(scene.add.image(650, 420, "enemy").setScale(1));
  scene.enemies.add(scene.add.image(750, 980, "enemy").setScale(1));
  scene.enemies.add(scene.add.image(1380, 250, "enemy").setScale(1));
  scene.enemies.getChildren().forEach((enemy) => {
    enemy.isDeactivated = false;
    enemy.isDefusing = false;
    enemy.isColliding = false;
    enemy.defuseBar = scene.add.rectangle(enemy.x, enemy.y - 30, 25, 5, 65280);
    enemy.defuseBar.setVisible(false);
    enemy.defuseProgress = 0;
    enemy.deactivationTextBg = scene.add.image(enemy.x, enemy.y - 140, "box").setOrigin(0.5).setVisible(false);
    enemy.deactivationText = scene.add.text(enemy.x, enemy.y - 140, "Deactivating in: <b>3</b>", {
      fontSize: "30px",
      fontFamily: "outfit",
      color: "black",
      backgroundColor: "#C0BDB9",
      align: "center"
    }).setOrigin(0.5).setVisible(false);
  });
  scene.bullets = scene.physics.add.group({
    maxSize: 100,
    allowGravity: false
  });
  scene.anims.create({
    key: "walk",
    frames: scene.anims.generateFrameNumbers("hero", { start: 0, end: 5 }),
    frameRate: 10,
    repeat: -1
  });
  scene.cursors = scene.input.keyboard.createCursorKeys();
  scene.physics.add.collider(scene.hero, scene.platforms, (hero, platform) => {
    if (hero.body.touching.down && platform.body.touching.up) {
      hero.standingPlatform = platform;
      platform.prevX = platform.x;
    }
  }, null, scene);
  scene.physics.world.on("worldstep", () => {
    if (scene.hero && scene.hero.body && scene.hero.standingPlatform && !scene.hero.body.touching.down) {
      scene.hero.standingPlatform = null;
    }
  });
  scene.physics.add.collider(scene.hero, scene.enemies, (hero, enemy) => {
    if (!enemy.isDeactivated) {
      const heroIsFromRight = hero.x > enemy.x;
      if (heroIsFromRight) {
        enemy.isColliding = true;
        enemy.isDefusing = true;
        enemy.defuseBar.setVisible(true);
        enemy.deactivationText.setVisible(true);
        enemy.deactivationTextBg.setVisible(true);
        if (enemy.defuseProgress === void 0) {
          enemy.defuseProgress = 0;
        }
      }
    }
  }, null, scene);
  scene.physics.add.collider(scene.hero, scene.bullets, (hero, bullet) => handleHeroBulletCollision(scene, hero, bullet), null, scene);
  scene.bulletTimer = scene.time.addEvent({
    delay: 1e3,
    callback: () => {
      scene.enemies.getChildren().forEach((enemy) => {
        if (!enemy.isDeactivated) {
          fireBullet(scene, enemy);
        }
      });
    },
    callbackScope: scene,
    loop: true
  });
}
function fireBullet(scene, enemy) {
  const bullet = scene.bullets.create(enemy.x, enemy.y, "round_bullet");
  if (bullet) {
    bullet.setScale(0.051);
    const angle = Phaser.Math.Between(0, 360);
    const speed = 400;
    scene.physics.velocityFromAngle(angle, speed, bullet.body.velocity);
    scene.sound.play("gun", { volume: 0.5 });
  }
}
function deactivateEnemy(scene, enemy) {
  enemy.isDeactivated = true;
  enemy.setTexture("enemy").setAngle(-80);
  enemy.defuseBar.setVisible(false);
  enemy.deactivationText.setText("Enemy deactivated!");
  enemy.deactivationText.setVisible(true);
  enemy.deactivationTextBg.setVisible(true);
  enemy.isDefusing = false;
  enemy.isColliding = false;
  enemy.defuseProgress = 0;
  if (enemy.blinkTween) {
    enemy.blinkTween.stop();
    enemy.blinkTween = null;
    enemy.setAlpha(1);
  }
  scene.time.delayedCall(2e3, () => {
    enemy.deactivationText.setVisible(false);
    enemy.deactivationTextBg.setVisible(false);
  });
  if (scene.enemies.getChildren().every((e) => e.isDeactivated)) {
    win(scene);
  }
}
function notifyParent(type, data) {
  if (window.parent !== window) {
    window.parent.postMessage({ type, ...data }, "*");
  }
}
function handleHeroBulletCollision(scene, hero, bullet) {
  bullet.destroy();
  hero.hp -= scene.bulletDamage;
  if (navigator.vibrate) {
    const success = navigator.vibrate(200);
    console.log("Vibration attempted, supported:", success);
  } else {
    console.log("Vibration API not supported, using screen shake fallback");
  }
  scene.cameras.main.shake(200, 0.01);
  if (hero.hp === 200) {
    scene.hpImage.setTexture("hp1");
  } else if (hero.hp === 150) {
    scene.hpImage.setTexture("hp2");
  } else if (hero.hp === 100) {
    scene.hpImage.setTexture("hp3");
  } else if (hero.hp === 50) {
    scene.hpImage.setTexture("hp4");
  } else if (hero.hp <= 0) {
    hero.hp = 0;
    hero.destroy();
    scene.time.delayedCall(500, () => {
      gameovr(scene);
    });
  }
}
function win(scene) {
  scene.physics.pause();
  if (scene.bgm) {
    scene.bgm.stop();
  }
  const overlay = scene.add.rectangle(960, 540, SCREEN_WIDTH, SCREEN_HEIGHT, 0, 0.7).setDepth(10);
  const lvlbox = scene.add.image(960, 500, "lvlbox").setOrigin(0.5).setDepth(11);
  const lvltxt = scene.add.text(680, 460, "Level Completed!", {
    fontSize: "bold 70px",
    fontFamily: "outfit",
    backgroundColor: "#0D0D0D",
    color: "#ffffff"
  }).setDepth(12);
  const nextbtn = scene.add.image(1200, 730, "nextbtn").setOrigin(0.5).setInteractive().setDepth(11);
  nextbtn.on("pointerdown", () => {
    overlay.destroy();
    lvlbox.destroy();
    lvltxt.destroy();
    nextbtn.destroy();
    restart.destroy();
    notifyParent("sceneComplete", { result: "win" });
  });
  const restart = scene.add.image(740, 730, "restart").setOrigin(0.5).setInteractive().setDepth(11);
  restart.on("pointerdown", () => {
    overlay.destroy();
    lvlbox.destroy();
    lvltxt.destroy();
    nextbtn.destroy();
    restart.destroy();
    scene.scene.restart();
  });
}
function gameovr(scene) {
  scene.physics.pause();
  if (scene.bgm) {
    scene.bgm.stop();
  }
  if (scene.timerSound) {
    scene.timerSound.stop();
  }
  scene.sound.stopByKey("gun");
  if (scene.bulletTimer) {
    scene.bulletTimer.remove();
  }
  const overlay = scene.add.rectangle(960, 540, SCREEN_WIDTH, SCREEN_HEIGHT, 0, 0.7).setDepth(10);
  const gameovrbg = scene.add.image(960, 440, "gameovrbg").setOrigin(0.5).setDepth(11);
  const lvltxt = scene.add.text(800, 400, "Game Over", {
    fontSize: "bold 70px",
    fontFamily: "outfit",
    backgroundColor: "#0D0D0D",
    color: "#ffffff"
  }).setDepth(12);
  const restart = scene.add.image(960, 660, "restart1").setOrigin(0.5).setInteractive().setDepth(11);
  restart.on("pointerdown", () => {
    overlay.destroy();
    gameovrbg.destroy();
    lvltxt.destroy();
    restart.destroy();
    scene.scene.restart();
  });
}

// ../../../../../../home/user/browser-games-3/s7-robot-destruction/_inline0.js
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
  scene: GamePlayScene
});
