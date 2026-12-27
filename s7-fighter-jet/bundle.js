var __modurl=new URL("bundle.js",document.baseURI).href;

// ../../../../../../home/user/browser-games-3/s7-fighter-jet/mechanics.js
var SCREEN_WIDTH = 1920;
var SCREEN_HEIGHT = 1080;
var GamePlayScene = class extends Phaser.Scene {
  constructor() {
    super("GamePlayScene");
  }
  preload() {
    const basePath = __modurl.substring(0, __modurl.lastIndexOf("/"));
    this.load.json("levelConfig", `${basePath}/config.json`);
    this.load.once("filecomplete-json-levelConfig", () => {
      const cfg = this.cache.json.get("levelConfig");
      this.levelData = cfg;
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
      const audio = cfg.audio || {};
      for (const [key, url] of Object.entries(audio)) {
        if (!url || typeof url !== "string") continue;
        const audioUrl = /^https?:\/\//i.test(url) || url.startsWith("//") ? url : `${basePath}/${url}`;
        this.load.audio(key, audioUrl).on("error", () => {
          console.error(`Failed to load audio "${key}" from ${audioUrl}`);
        });
      }
      this.load.start();
    });
  }
  create() {
    const cfg = this.levelData;
    this.jetHits = 0;
    this.score = 0;
    this.jetCrashed = false;
    this.canBeHit = true;
    this.totalSpawned = 0;
    this.requiredKills = cfg.requiredKills || 8;
    this.maxTerrorists = cfg.maxTerrorists || 8;
    this.gameEnded = false;
    this.sounds = {
      jetMove: this.sound.add("jet_move"),
      missileLaunch: this.sound.add("jet_missile"),
      rocketLaunch: this.sound.add("terrorist_rocket"),
      missileHit: this.sound.add("missile_hit"),
      rocketHit: this.sound.add("rocket_hit"),
      explosion: this.sound.add("explosion")
    };
    this.physics.world.setBounds(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    this.physics.world.gravity.y = 0;
    this.terrorists = this.physics.add.group();
    this.missiles = this.physics.add.group();
    this.rockets = this.physics.add.group();
    if (this.bgm) {
      this.bgm.stop();
    }
    this.bgm = this.sound.add("bgm", { loop: true, volume: 0.6 });
    this.bgm.play();
    this.add.image(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2, "background").setDisplaySize(SCREEN_WIDTH, SCREEN_HEIGHT);
    this.bgOverlay = this.add.rectangle(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, 0, 0.8).setOrigin(0, 0).setDepth(1);
    addGameOverUIElements(this);
    addLevelCompleteUIElements(this);
    addRetryUIElements(this);
    this.jet = this.physics.add.sprite(960, 150, "fighter").setDisplaySize(320, 107.5).setCollideWorldBounds(true).setDepth(3).setVisible(false);
    this.jet.body.allowGravity = false;
    this.cursors = this.input.keyboard.createCursorKeys();
    this.jetHealth = 5;
    this.healthBar = this.add.graphics().setDepth(5);
    this.healthBar.setVisible(false);
    addPlayButton(this);
    this.events.on("levelComplete", () => {
      this.gameEnded = true;
      this.physics.world.pause();
      if (this.jet) {
        this.jet.destroy();
        this.jet = null;
      }
      if (this.healthBar) {
        this.healthBar.clear();
        this.healthBar.destroy();
        this.healthBar = null;
      }
      if (this.winBg) this.winBg.setVisible(true);
      this.levelCompleteUI.setVisible(true);
      if (this.joystick) {
        this.joystick.bg.setVisible(false);
        this.joystick.knob.setVisible(false);
      }
    });
    this.joystick = createJoystick(this);
    this.joystick.bg.setVisible(false);
    this.joystick.knob.setVisible(false);
    this.input.addPointer(2);
    this.input.on("pointerup", () => {
      if (this.scale.fullscreen.available) {
        this.scale.startFullscreen();
      }
    });
  }
  update() {
    if (this.gameEnded) return;
    if (!this.jet || !this.jet.active || !this.jet.body) return;
    this.jet.setVelocityX(0);
    if (this.joystick && this.joystick.force > 0) {
      const forceX = this.joystick.forceX;
      this.jet.setVelocityX(forceX * 400);
      this.jet.setAngle(forceX * 10);
      if (!this.sounds.jetMove.isPlaying) {
        this.sounds.jetMove.play({ volume: 0.5 });
      }
    } else {
      this.jet.setAngle(0);
    }
    this.terrorists.getChildren().forEach((t) => {
      t.x += 2 * t.getData("direction");
      if (t.x < 50 || t.x > 1870) t.setData("direction", -t.getData("direction"));
    });
    this.missiles.getChildren().forEach((m) => {
      if (m.active && m.y > 1080) {
        playExplosion(this, m.x, 980);
        m.destroy();
      }
    });
  }
};
function addGameOverUIElements(scene) {
  if (scene.textures.exists("ovrbg")) {
    scene.ovrBg = scene.add.image(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2, "ovrbg").setDisplaySize(SCREEN_WIDTH, SCREEN_HEIGHT).setDepth(1.5).setVisible(false);
  }
  const gameOverUI = scene.add.container(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2).setDepth(2);
  const gameOverBg = scene.add.image(0, -100, "game_over_bg").setDisplaySize(666, 216).setDepth(2);
  gameOverUI.add(gameOverBg);
  const gameOverText = scene.add.text(30, -94, scene.levelData.text.game_over, {
    fontSize: "70px",
    color: "#fff",
    fontFamily: "Arial"
  }).setOrigin(0.5).setDepth(3);
  gameOverUI.add(gameOverText);
  const replayButton = scene.add.image(0, 130, "replay_button2").setInteractive().setDisplaySize(666, 145);
  replayButton.on("pointerdown", () => {
    if (scene.bgm) {
      scene.bgm.stop();
    }
    scene.scene.restart();
  });
  gameOverUI.add(replayButton);
  gameOverUI.setVisible(false);
  scene.gameOverUI = gameOverUI;
}
function addLevelCompleteUIElements(scene) {
  if (scene.textures.exists("winbg")) {
    scene.winBg = scene.add.image(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2, "winbg").setDisplaySize(SCREEN_WIDTH, SCREEN_HEIGHT).setDepth(1.5).setVisible(false);
  }
  const levelCompleteUI = scene.add.container(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2).setDepth(2);
  const levelCompleteBg = scene.add.image(0, -100, "level_complete").setDisplaySize(914, 217).setDepth(2);
  levelCompleteUI.add(levelCompleteBg);
  const levelCompleteText = scene.add.text(-15, -94, scene.levelData.text.level_complete, {
    fontSize: "70px",
    color: "#fff",
    fontFamily: "Arial"
  }).setOrigin(0.5).setDepth(3);
  levelCompleteUI.add(levelCompleteText);
  const replayButton = scene.add.image(-230, 130, "replay_button").setInteractive().setDisplaySize(441, 145);
  replayButton.on("pointerdown", () => {
    if (scene.bgm) {
      scene.bgm.stop();
    }
    scene.scene.restart();
  });
  levelCompleteUI.add(replayButton);
  const nextLevelButton = scene.add.image(240, 130, "next_level_button").setInteractive().setDisplaySize(441, 145);
  nextLevelButton.on("pointerdown", () => notifyParent("sceneComplete", { result: "win" }));
  levelCompleteUI.add(nextLevelButton);
  levelCompleteUI.setVisible(false);
  scene.levelCompleteUI = levelCompleteUI;
}
function notifyParent(type, data) {
  if (window.parent !== window) {
    window.parent.postMessage({ type, ...data }, "*");
  }
}
function addRetryUIElements(scene) {
  const retryBg = scene.add.rectangle(0, 0, 400, 200, 0, 0.8);
  const retryText = scene.add.text(0, -50, scene.levelData.text.retry_message, {
    fontSize: "40px",
    color: "#fff"
  }).setOrigin(0.5);
  const retryButton = scene.add.text(0, 40, scene.levelData.text.retry_button, {
    fontSize: "36px",
    backgroundColor: "#fff",
    color: "#000"
  }).setOrigin(0.5).setPadding(10).setInteractive().on("pointerdown", () => scene.scene.restart());
  scene.retryUI = scene.add.container(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2);
  scene.retryUI.add([retryBg, retryText, retryButton]);
  scene.retryUI.setVisible(false);
}
function addPlayButton(scene) {
  if (scene.textures.exists("htpbg")) {
    scene.htpBg = scene.add.image(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2, "htpbg").setDisplaySize(SCREEN_WIDTH, SCREEN_HEIGHT).setDepth(1.2);
  }
  const dialogBg = scene.add.image(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 100, "dialog_bg").setDisplaySize(837, 494).setDepth(2).setOrigin(0.5);
  const titleText = scene.add.text(
    SCREEN_WIDTH / 2,
    SCREEN_HEIGHT / 2 - 254,
    scene.levelData.text.how_to_play,
    {
      fontSize: "70px",
      color: "#fff",
      font: "bold 70px Arial"
    }
  ).setOrigin(0.5).setDepth(3);
  const descriptionText = scene.add.text(
    SCREEN_WIDTH / 2 - 230,
    SCREEN_HEIGHT / 2 - 100,
    scene.levelData.text.play_description,
    {
      fontSize: "60px",
      wordWrap: { width: 820 },
      color: "#fff",
      fontFamily: "Arial"
    }
  ).setOrigin(0.5).setDepth(3);
  const descriptionText1 = scene.add.text(
    SCREEN_WIDTH / 2 - 230,
    SCREEN_HEIGHT / 2 + 50,
    "Dodge:",
    {
      fontSize: "60px",
      wordWrap: { width: 820 },
      color: "#fff",
      fontFamily: "Arial"
    }
  ).setOrigin(0.5).setDepth(3);
  const img = scene.add.image(1e3, 450, "fighter").setDepth(11).setScale(0.5);
  const img1 = scene.add.image(900, 590, "missile").setDepth(11).setScale(0.3);
  const playButton = scene.add.image(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 275, "play_button").setInteractive().setDisplaySize(837, 143).setDepth(3);
  playButton.on("pointerdown", () => {
    scene.sounds.jetMove.play();
    startGame(scene);
    updateHealthBar(scene);
    scene.healthBar.setVisible(true);
    if (scene.joystick) {
      scene.joystick.bg.setVisible(true);
      scene.joystick.knob.setVisible(true);
    }
    scene.bgOverlay.setVisible(false);
    if (scene.htpBg) scene.htpBg.setVisible(false);
    playButton.setVisible(false);
    titleText.setVisible(false);
    img.setVisible(false);
    img1.setVisible(false);
    descriptionText.setVisible(false);
    descriptionText1.setVisible(false);
    dialogBg.setVisible(false);
    scene.jet.setVisible(true);
  });
}
function createJoystick(scene) {
  const bg = scene.add.image(200, SCREEN_HEIGHT / 2, "joystick_bg").setDepth(10).setScrollFactor(0).setInteractive();
  const knob = scene.add.image(200, SCREEN_HEIGHT / 2, "joystick_knob").setDepth(11).setScrollFactor(0).setInteractive();
  let dragging = false;
  let startX = knob.x;
  let maxDist = 100;
  let forceX = 0;
  knob.on("pointerdown", () => dragging = true);
  scene.input.on("pointerup", () => {
    dragging = false;
    knob.x = startX;
    forceX = 0;
  });
  scene.input.on("pointermove", (pointer) => {
    if (!dragging) return;
    const dx = pointer.x - startX;
    const clamped = Phaser.Math.Clamp(dx, -maxDist, maxDist);
    knob.x = startX + clamped;
    forceX = clamped / maxDist;
  });
  return {
    bg,
    // <- so we can hide/show from scene
    knob,
    forceX: 0,
    get force() {
      return Math.abs(forceX);
    },
    get forceX() {
      return forceX;
    }
  };
}
function startGame(scene) {
  scene.time.addEvent({
    delay: 3e3,
    loop: true,
    callback: () => {
      if (!scene.jet.active) return;
      const missile = scene.missiles.create(scene.jet.x, scene.jet.y + 20, "missile").setScale(0.25).setDepth(2);
      missile.setVelocityY(500);
      scene.sounds.missileLaunch.play();
      missile.body.allowGravity = false;
    }
  });
  scene.time.addEvent({
    delay: 4e3,
    loop: true,
    callback: () => {
      scene.terrorists.getChildren().forEach((t) => {
        if (t.active) {
          const rocket = scene.rockets.create(t.x, t.y - 20, "rocket").setDisplaySize(62.54, 48.8).setDepth(1);
          rocket.setVelocityY(-500);
          scene.sounds.rocketLaunch.play();
          rocket.body.allowGravity = false;
        }
      });
    }
  });
  scene.physics.add.overlap(scene.missiles, scene.terrorists, (missile, terrorist) => {
    playExplosion(scene, terrorist.x, terrorist.y);
    missile.destroy();
    terrorist.destroy();
    scene.score++;
    scene.sounds.missileHit.play();
    spawnTerrorists(scene, 1);
    if (scene.score >= scene.requiredKills) {
      scene.events.emit("levelComplete");
    }
  });
  spawnTerrorists(scene, 4);
  setupJetCollisions(scene);
}
function spawnTerrorists(scene, count = 1) {
  for (let i = 0; i < count; i++) {
    if (scene.totalSpawned >= scene.maxTerrorists) return;
    const x = Phaser.Math.Between(100, 1820);
    const idx = Phaser.Math.Between(1, 4);
    const t = scene.physics.add.sprite(x, 900, `terrorist${idx}`).setDisplaySize(164, 315).setDepth(1);
    t.body.allowGravity = false;
    t.setData("direction", Phaser.Math.Between(0, 1) === 0 ? -1 : 1);
    scene.terrorists.add(t);
    scene.totalSpawned++;
  }
}
function setupJetCollisions(scene) {
  scene.physics.add.overlap(scene.rockets, scene.jet, (rocket) => {
    if (!scene.canBeHit || scene.jetCrashed) return;
    scene.canBeHit = false;
    rocket.destroy();
    scene.sounds.rocketHit.play();
    scene.jetHealth--;
    updateHealthBar(scene);
    playExplosion(scene, scene.jet.x, scene.jet.y, "explosion2");
    scene.jet.setTint(16711680);
    scene.time.delayedCall(200, () => {
      scene.jet.clearTint();
      scene.canBeHit = true;
    });
    if (scene.jetHealth > 0) {
      respawnJet(scene);
    } else if (!scene.jetCrashed) {
      scene.jetCrashed = true;
      crashAndBurn(scene);
    }
  });
}
function updateHealthBar(scene) {
  scene.healthBar.clear();
  const barWidth = 300;
  const barHeight = 25;
  const x = 860;
  const y = 30;
  scene.healthBar.fillStyle(5592405, 1);
  scene.healthBar.fillRect(x, y, barWidth, barHeight);
  const healthRatio = Phaser.Math.Clamp(scene.jetHealth / 5, 0, 1);
  scene.healthBar.fillStyle(16711680, 1);
  scene.healthBar.fillRect(x, y, barWidth * healthRatio, barHeight);
}
function respawnJet(scene) {
  const oldJet = scene.jet;
  oldJet.destroy();
  scene.time.delayedCall(600, () => {
    scene.jet = scene.physics.add.sprite(960, 150, "fighter").setDisplaySize(320, 107.5).setCollideWorldBounds(true).setDepth(3);
    scene.jet.body.allowGravity = false;
    setupJetCollisions(scene);
  });
}
function crashAndBurn(scene) {
  const crashJet = scene.physics.add.sprite(scene.jet.x, scene.jet.y, "fighter").setDisplaySize(320, 107.5).setAngle(45).setDepth(3);
  crashJet.setVelocity(0, 300);
  crashJet.setAngularVelocity(200);
  crashJet.setCollideWorldBounds(false);
  crashJet.body.allowGravity = false;
  for (let i = 1; i <= 4; i++) {
    scene.time.delayedCall(500 * i, () => {
      playExplosion(scene, crashJet.x + Phaser.Math.Between(-40, 40), crashJet.y + Phaser.Math.Between(-20, 20));
    });
  }
  scene.time.delayedCall(1200, () => {
    playExplosion(scene, crashJet.x, 980, "explosion2");
    crashJet.destroy();
    scene.gameEnded = true;
    scene.physics.world.pause();
    if (scene.joystick) {
      scene.joystick.bg.setVisible(false);
      scene.joystick.knob.setVisible(false);
    }
    if (scene.ovrBg) scene.ovrBg.setVisible(true);
    scene.gameOverUI.setVisible(true);
  });
}
function playExplosion(scene, x, y, texture = "explosion") {
  const boom = scene.add.image(x, y, texture).setDisplaySize(495, 400).setDepth(4);
  scene.sounds.explosion.play();
  scene.tweens.add({
    targets: boom,
    alpha: 0,
    duration: 400,
    onComplete: () => boom.destroy()
  });
}

// ../../../../../../home/user/browser-games-3/s7-fighter-jet/_inline0.js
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
