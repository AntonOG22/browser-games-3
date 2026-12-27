var __modurl=new URL("bundle.js",document.baseURI).href;

// ../../../../../../home/user/browser-games-3/s7-flip-jump/mechanics.js
var FlipJumpScene = class extends Phaser.Scene {
  constructor() {
    super("FlipJumpScene");
    Object.getOwnPropertyNames(Object.getPrototypeOf(this)).forEach((fn) => {
      if (typeof this[fn] === "function") this[fn] = this[fn].bind(this);
    });
    this.isGameOver = false;
    this.isGameStarted = false;
    this.distance = 0;
    this.overlays = {};
    this.gameState = "start";
    this.levelConfig = null;
    this.sceneReady = false;
    this.bgmSound = null;
    this.assetsReady = false;
  }
  preload() {
    const basePath = __modurl.substring(0, __modurl.lastIndexOf("/"));
    if (this.load.setCORS) this.load.setCORS("anonymous");
    this.load.once("complete", () => {
      this.assetsReady = true;
      const tex = this.textures.get("player");
      const src = tex && tex.getSourceImage ? tex.getSourceImage().src : "(no src)";
      console.log("[Preload] FINAL player texture src:", src);
      if (this.scene.isActive()) {
        this.initSceneFromConfig();
      }
    });
    this.load.on("loaderror", (file) => {
      if (file?.key === "player") {
        console.error("[Preload] Failed to load player sheet:", file?.src);
      }
    });
    if (this.cache.json.exists("levelConfig")) {
      this.levelConfig = this.cache.json.get("levelConfig");
      this.loadAssetsFromConfig(this.levelConfig, basePath);
    } else {
      this.load.json("levelConfig", `${basePath}/config.json`);
      this.load.once("filecomplete-json-levelConfig", () => {
        this.levelConfig = this.cache.json.get("levelConfig");
        this.loadAssetsFromConfig(this.levelConfig, basePath);
      });
    }
  }
  loadAssetsFromConfig(cfg, basePath) {
    const resolveUrl = (u) => {
      if (!u) return null;
      if (/^(https?:)?\/\//i.test(u) || /^data:/i.test(u)) return u;
      return `${basePath}/${u}`;
    };
    const sheets = cfg.spritesheets || {};
    const img1 = cfg.images1 || {};
    let playerUrl = null;
    if (img1.player) {
      playerUrl = resolveUrl(img1.player);
    } else if (sheets.player && (sheets.player.url || sheets.player.path)) {
      playerUrl = resolveUrl(sheets.player.url || sheets.player.path);
    } else {
      playerUrl = resolveUrl("assets/player.png");
    }
    this.load.image("player", playerUrl);
    for (const [key, data] of Object.entries(sheets)) {
      if (key === "player") continue;
      const src = data.url || data.path;
      const sheetUrl = resolveUrl(src);
      const frameW = data.frameWidth || 103;
      const frameH = data.frameHeight || 143;
      this.load.spritesheet(key, sheetUrl, { frameWidth: frameW, frameHeight: frameH });
    }
    for (const [key, url] of Object.entries(cfg.images2 || {})) {
      this.load.image(key, resolveUrl(url));
    }
    for (const [key, url] of Object.entries(cfg.images1 || {})) {
      this.load.image(key, resolveUrl(url));
    }
    for (const [key, url] of Object.entries(cfg.ui || {})) {
      this.load.image(key, resolveUrl(url));
    }
    for (const [key, url] of Object.entries(cfg.audio || {})) {
      this.load.audio(key, resolveUrl(url));
    }
    this.load.start();
  }
  create() {
    this.events.once("shutdown", this.cleanup, this);
    this.events.once("destroy", this.cleanup, this);
    if (!this.bgmSound) {
      this.bgmSound = this.sound.add("bgm", { loop: true, volume: 0.5 });
    }
    this.bgmSound.play();
    if (this.assetsReady) {
      this.initSceneFromConfig();
    } else {
      this.load.once("complete", () => {
        if (this.scene.isActive()) this.initSceneFromConfig();
      });
    }
  }
  initSceneFromConfig() {
    this.sceneReady = false;
    Object.values(this.overlays).forEach((overlay) => overlay.destroy && overlay.destroy());
    this.overlays = {};
    const cfg = this.levelConfig;
    const orientation = cfg.orientation;
    const game = cfg.game;
    const colors = cfg.colors;
    const texts = cfg.texts;
    this.GAME_WIDTH = orientation.width;
    this.GAME_HEIGHT = orientation.height;
    this.PLAYER_SIZE = game.playerSize;
    this.OBSTACLE_WIDTH = game.obstacleWidth;
    this.OBSTACLE_HEIGHT = game.obstacleHeight;
    this.FLOOR_Y = this.GAME_HEIGHT - game.floorOffsetY;
    this.CEILING_Y = game.ceilingOffsetY;
    this.PLAYER_SPEED = game.playerSpeed;
    this.OBSTACLE_SPEED = game.obstacleSpeed;
    this.finishLineX = game.finishLineX;
    this.OBSTACLE_GAP_MIN = game.obstacleGapMin;
    this.OBSTACLE_GAP_MAX = game.obstacleGapMax;
    this.PLAYER_GRAVITY = game.playerGravity || 2e3;
    this.isGameOver = false;
    this.isGameStarted = false;
    this.distance = 0;
    this.gameState = "start";
    this.gravityDown = true;
    if (cfg.orientation?.frame === "landscape" && screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("landscape-primary").catch((err) => console.warn("Orientation lock failed:", err));
    }
    this.sys.cameras.main.setBackgroundColor(colors.background);
    this.floor = this.add.tileSprite(
      this.GAME_WIDTH / 2,
      this.FLOOR_Y + this.OBSTACLE_HEIGHT / 2,
      this.GAME_WIDTH,
      this.OBSTACLE_HEIGHT,
      "floor"
    );
    this.ceiling = this.add.tileSprite(
      this.GAME_WIDTH / 2,
      this.CEILING_Y - this.OBSTACLE_HEIGHT / 2,
      this.GAME_WIDTH,
      this.OBSTACLE_HEIGHT,
      "ceiling"
    );
    this.physics.add.existing(this.floor, true);
    this.physics.add.existing(this.ceiling, true);
    this.floor.body.setSize(this.GAME_WIDTH, this.OBSTACLE_HEIGHT);
    this.floor.body.setOffset(0, 0);
    this.ceiling.body.setSize(this.GAME_WIDTH, this.OBSTACLE_HEIGHT);
    this.ceiling.body.setOffset(0, 0);
    this.player = this.physics.add.sprite(
      80,
      this.FLOOR_Y - this.PLAYER_SIZE / 2,
      "player"
    );
    this.physics.add.collider(this.player, this.floor);
    this.physics.add.collider(this.player, this.ceiling);
    const tex = this.textures.get("player");
    let baseWidth = 103;
    let baseHeight = 143;
    try {
      const srcImg = tex && tex.getSourceImage && tex.getSourceImage();
      if (srcImg) {
        baseWidth = srcImg.width || baseWidth;
        baseHeight = srcImg.height || baseHeight;
      }
    } catch (e) {
    }
    const scaleX = this.PLAYER_SIZE / baseWidth;
    const scaleY = this.PLAYER_SIZE / baseHeight;
    this.player.setScale(scaleX + 0.3, scaleY + 0.25);
    this.playerHalfHeight = this.player.displayHeight / 2;
    const bodyWidth = this.PLAYER_SIZE * 0.6;
    const bodyHeight = this.PLAYER_SIZE * 0.9;
    this.player.body.setSize(bodyWidth + 200, bodyHeight + 500, true);
    this.player.body.setCollideWorldBounds(false);
    this.player.body.allowGravity = false;
    this.obstacles = this.physics.add.staticGroup();
    this.finishLine = this.add.sprite(this.finishLineX + 165, this.FLOOR_Y - 500, "finish");
    this.finishLine.displayHeight = this.OBSTACLE_HEIGHT * 9;
    this.finishLine.displayWidth = 96;
    this.physics.add.existing(this.finishLine, true);
    this.finishLine.body.setSize(this.finishLine.displayWidth, this.finishLine.displayHeight, true);
    this.physics.add.overlap(this.player, this.finishLine, this.reachFinish, null, this);
    this.physics.add.overlap(this.player, this.obstacles, this.hitObstacle, null, this);
    this.distanceText = this.add.text(200, 45, "", {
      font: "45px outfit",
      fill: "black"
    }).setDepth(10).setScrollFactor(0);
    this.targettextr = this.add.text(1480, 45, `Target: ${this.finishLineX}`, {
      font: "45px outfit",
      fill: "black"
    }).setDepth(10).setScrollFactor(0);
    this.add.image(360, 70, "scorebar").setScale(1.2, 1).setScrollFactor(0);
    this.add.image(1600, 70, "scorebar").setScale(1.2, 1).setScrollFactor(0);
    this.createObstacles();
    this.sys.cameras.main.startFollow(this.player, false, 1, 0);
    this.sys.cameras.main.setBounds(0, 0, this.finishLineX + 200, this.GAME_HEIGHT);
    this.createStartOverlay();
    this.createGameOverOverlay();
    this.createLevelCompleteOverlay();
    this.hideAllOverlays();
    this.showStartOverlay();
    this.input.on("pointerdown", this.handleInput, this);
  }
  cleanup() {
    try {
      this.physics.pause();
      if (this.bgmSound?.isPlaying) this.bgmSound.stop();
      this.input?.removeAllListeners();
      if (this.player) {
        this.player.anims?.stop();
        this.player.destroy();
        this.player = null;
      }
      Object.values(this.overlays || {}).forEach((o) => o?.destroy?.());
      this.overlays = {};
      ["idle", "run"].forEach((k) => this.anims.exists(k) && this.anims.remove(k));
      this.assetsReady = false;
      this.sceneReady = false;
    } catch (_) {
    }
  }
  // ----------------- OVERLAY HELPERS -------------------
  createStartOverlay() {
    const { GAME_WIDTH: w, GAME_HEIGHT: h, levelConfig } = this;
    const texts = levelConfig.texts;
    const ui = levelConfig.ui || {};
    const img2 = levelConfig.images2 || {};
    const container = this.add.container(w / 2, h / 2);
    let bgBehind = null;
    if ((ui.htpbg || img2.htpbg) && this.textures.exists("htpbg")) {
      bgBehind = this.add.image(0, 0, "htpbg");
      const sx = w / bgBehind.width;
      const sy = h / bgBehind.height;
      bgBehind.setScale(Math.max(sx, sy));
    }
    let panel;
    if (ui.start_overlay && this.textures.exists("start_overlay")) {
      panel = this.add.image(0, 0, "start_overlay");
      const targetWidth = w * 0.6;
      const s = targetWidth / panel.width;
      panel.setScale(s);
    } else {
      panel = this.add.rectangle(0, 0, 600, 500, 1118515, 0.98);
    }
    const desc = this.add.text(0, -200, texts.instructions || "", {
      font: "70px outfit",
      color: "#fff",
      align: "left"
    }).setOrigin(0.5);
    const desc1 = this.add.text(-300, 0, texts.instructions1 || "", {
      font: "50px outfit",
      color: "#fff",
      align: "left"
    }).setOrigin(0.5);
    const desc2 = this.add.text(100, 0, "Avoid:", {
      font: "50px outfit",
      color: "#fff",
      align: "left"
    }).setOrigin(0.5);
    const img = this.add.image(-100, 0, "player").setScale(0.3);
    const img1 = this.add.image(230, 0, "obstacle").setScale(0.3);
    let playBtn, playLabel;
    if (ui.button_play && this.textures.exists("button_play")) {
      playBtn = this.add.image(0, 420, "button_play").setInteractive({ useHandCursor: true });
      playLabel = this.add.text(0, 120, texts.startBtn || "", {
        font: "50px outfit",
        color: "#111"
      }).setOrigin(0.5);
    } else {
      playBtn = this.add.rectangle(0, 120, 220, 86, 6348893, 1).setInteractive({ useHandCursor: true });
      playLabel = this.add.text(0, 120, texts.startBtn || "", {
        font: "36px",
        color: "#111",
        fontWeight: "bold"
      }).setOrigin(0.5);
    }
    playBtn.on("pointerdown", () => {
      this.hideAllOverlays();
      this.startGame();
    });
    const children = [];
    if (bgBehind) children.push(bgBehind);
    children.push(panel, desc, desc1, desc2, img, img1, playBtn, playLabel);
    container.add(children);
    container.setDepth(1e3).setVisible(false);
    this.overlays.start = container;
  }
  createGameOverOverlay() {
    const { GAME_WIDTH: w, GAME_HEIGHT: h, levelConfig } = this;
    const texts = levelConfig.texts;
    const ui = levelConfig.ui || {};
    const img2 = levelConfig.images2 || {};
    const container = this.add.container(w / 2, h / 2);
    let bgBehind = null;
    if ((ui.ovrbg || img2.ovrbg) && this.textures.exists("ovrbg")) {
      bgBehind = this.add.image(0, 0, "ovrbg");
      const sx = w / bgBehind.width;
      const sy = h / bgBehind.height;
      bgBehind.setScale(Math.max(sx, sy));
    }
    let panel;
    if (ui.gameover_overlay && this.textures.exists("gameover_overlay")) {
      panel = this.add.image(0, 0, "gameover_overlay").setScale(0.55, 0.8);
      const targetWidth = w * 0.6;
      const s = targetWidth / panel.width;
      panel.setScale(s);
    } else {
      panel = this.add.rectangle(0, 0, 600, 500, 3346705, 0.98);
    }
    const overText = this.add.text(0, 0, texts.gameOver || "Try Again!", {
      font: "80px outfit",
      color: "#ffffffff"
    }).setOrigin(0.5);
    let retryBtn, retryLabel;
    if (ui.button_retry && this.textures.exists("button_retry")) {
      retryBtn = this.add.image(0, 400, "button_retry").setInteractive({ useHandCursor: true });
      retryLabel = this.add.text(0, 200, texts.restart || "", {
        font: "36px",
        color: "#111",
        fontWeight: "bold"
      }).setOrigin(0.5);
    } else {
      retryBtn = this.add.rectangle(0, 200, 220, 86, 6348893, 1).setInteractive({ useHandCursor: true });
      retryLabel = this.add.text(0, 200, texts.restart || "", {
        font: "36px",
        color: "#111",
        fontWeight: "bold"
      }).setOrigin(0.5);
    }
    retryBtn.on("pointerdown", () => {
      retryBtn.disableInteractive();
      this.hideAllOverlays();
      if (this.bgmSound?.isPlaying) {
        this.bgmSound.stop();
      }
      this.assetsReady = false;
      this.time.delayedCall(0, () => this.scene.restart());
    });
    const children = [];
    if (bgBehind) children.push(bgBehind);
    children.push(panel, overText, retryBtn, retryLabel);
    container.add(children);
    container.setDepth(1e3).setVisible(false);
    this.overlays.gameover = container;
  }
  createLevelCompleteOverlay() {
    const { GAME_WIDTH: w, GAME_HEIGHT: h, levelConfig } = this;
    const texts = levelConfig.texts;
    const ui = levelConfig.ui || {};
    const img2 = levelConfig.images2 || {};
    const container = this.add.container(w / 2, h / 2);
    let bgBehind = null;
    if ((ui.winbg || img2.winbg) && this.textures.exists("winbg")) {
      bgBehind = this.add.image(0, 0, "winbg");
      const sx = w / bgBehind.width;
      const sy = h / bgBehind.height;
      bgBehind.setScale(Math.max(sx, sy));
    }
    let panel;
    if (ui.levelcomplete_overlay && this.textures.exists("levelcomplete_overlay")) {
      panel = this.add.image(0, 0, "levelcomplete_overlay").setScale(0.55, 0.8);
      const targetWidth = w * 0.6;
      const s = targetWidth / panel.width;
      panel.setScale(s);
    } else {
      panel = this.add.rectangle(0, 0, 600, 500, 1127185, 0.98);
    }
    const winText = this.add.text(0, 0, texts.win || "You Win!", {
      font: "80px outfit",
      color: "#fafffaff",
      fontStyle: "bold"
    }).setOrigin(0.5);
    let playAgainBtn, nextBtn;
    if (ui.replay_level && this.textures.exists("replay_level") && ui.next && this.textures.exists("next")) {
      playAgainBtn = this.add.image(-260, 400, "replay_level").setInteractive({ useHandCursor: true });
      nextBtn = this.add.image(260, 400, "next").setInteractive({ useHandCursor: true });
    } else {
      playAgainBtn = this.add.rectangle(-220, 200, 220, 86, 6348893, 1).setInteractive({ useHandCursor: true });
      nextBtn = this.add.rectangle(220, 200, 220, 86, 6348893, 1).setInteractive({ useHandCursor: true });
    }
    playAgainBtn.on("pointerdown", () => {
      this.hideAllOverlays();
      if (this.bgmSound?.isPlaying) {
        this.bgmSound.stop();
      }
      this.assetsReady = false;
      this.time.delayedCall(0, () => this.scene.restart());
    });
    nextBtn.on("pointerdown", () => {
      this.hideAllOverlays();
      this.notifyParent("sceneComplete", { result: "win" });
    });
    const children = [];
    if (bgBehind) children.push(bgBehind);
    children.push(panel, winText, playAgainBtn, nextBtn);
    container.add(children);
    container.setDepth(1e3).setVisible(false);
    this.overlays.levelcomplete = container;
  }
  notifyParent(type, data) {
    if (window.parent !== window) {
      window.parent.postMessage({ type, ...data }, "*");
    }
  }
  hideAllOverlays() {
    Object.values(this.overlays).forEach((overlay) => overlay.setVisible(false));
  }
  showStartOverlay() {
    this.hideAllOverlays();
    this.overlays.start.setVisible(true);
    this.gameState = "start";
  }
  showGameOverOverlay() {
    this.hideAllOverlays();
    this.centerOverlay(this.overlays.gameover);
    this.overlays.gameover.setVisible(true);
    this.gameState = "gameover";
  }
  showLevelCompleteOverlay() {
    this.hideAllOverlays();
    this.centerOverlay(this.overlays.levelcomplete);
    this.overlays.levelcomplete.setVisible(true);
    this.gameState = "levelcomplete";
  }
  // Keep overlays camera-centered
  centerOverlay(overlay) {
    overlay.x = this.sys.cameras.main.scrollX + this.GAME_WIDTH / 2;
    overlay.y = this.GAME_HEIGHT / 2;
  }
  // --------------- GAME LOGIC ----------------
  createObstacles() {
    if (this.obstacles) this.obstacles.clear(true, true);
    let xPos = 500;
    while (xPos < this.finishLineX - 400) {
      const gap = Phaser.Math.Between(this.OBSTACLE_GAP_MIN, this.OBSTACLE_GAP_MAX);
      xPos += gap;
      const yPos = Phaser.Math.Between(0, 1) === 0 ? this.FLOOR_Y - this.OBSTACLE_HEIGHT / 2 + 50 : this.CEILING_Y + this.OBSTACLE_HEIGHT / 2 - 50;
      const obs = this.obstacles.create(xPos, yPos, "obstacle");
      obs.displayWidth = this.OBSTACLE_WIDTH;
      obs.displayHeight = this.OBSTACLE_HEIGHT * 2;
      obs.refreshBody();
    }
  }
  handleInput() {
    if (this.gameState === "playing") {
      this.flipGravity();
    }
  }
  startGame() {
    this.gameState = "playing";
    this.hideAllOverlays();
    this.isGameOver = false;
    this.isGameStarted = true;
    this.distance = 0;
    this.gravityDown = true;
    this.player.x = 80;
    this.player.y = this.FLOOR_Y - this.playerHalfHeight;
    this.player.body.enable = true;
    this.player.body.setVelocityX(this.PLAYER_SPEED);
    this.player.body.setGravityY(this.gravityDown ? this.PLAYER_GRAVITY : -this.PLAYER_GRAVITY);
    this.physics.resume();
    this.sys.cameras.main.startFollow(this.player, false, 1, 0);
    this.distanceText.setText(this.levelConfig.texts.distance + "");
  }
  flipGravity() {
    if (this.isGameOver || !this.isGameStarted || this.gameState !== "playing") return;
    if (!this.player || !this.player.body) return;
    this.gravityDown = !this.gravityDown;
    const body = this.player.body;
    if (this.gravityDown) {
      this.player.setFlipY(false);
      this.player.y = this.FLOOR_Y - this.playerHalfHeight;
      body.setGravityY(this.PLAYER_GRAVITY);
    } else {
      this.player.setFlipY(true);
      this.player.y = this.CEILING_Y + this.playerHalfHeight;
      body.setGravityY(-this.PLAYER_GRAVITY);
    }
    body.updateFromGameObject();
  }
  hitObstacle() {
    if (this.isGameOver || this.gameState !== "playing") return;
    try {
      if (this.cache.audio && this.cache.audio.exists("bomb")) {
        this.sound.play("bomb");
      }
    } catch (e) {
      console.warn("[FlipJump] Failed to play bomb sound:", e);
    }
    this.isGameOver = true;
    this.sys.cameras.main.stopFollow();
    this.physics.pause();
    if (this.player) {
      this.player.anims?.stop();
      this.player.destroy();
      this.player = null;
    }
    this.showGameOverOverlay();
  }
  reachFinish() {
    if (this.isGameOver || this.gameState !== "playing") return;
    this.isGameOver = true;
    this.sys.cameras.main.stopFollow();
    this.physics.pause();
    if (this.player) {
      this.player.anims?.stop();
      this.player.destroy();
      this.player = null;
    }
    this.showLevelCompleteOverlay();
  }
  update(time, delta) {
    if (this.floor && this.ceiling) {
      const scrollX = this.sys.cameras.main.scrollX;
      this.floor.x = scrollX + this.GAME_WIDTH / 2;
      this.ceiling.x = scrollX + this.GAME_WIDTH / 2;
      this.floor.tilePositionX = scrollX;
      this.ceiling.tilePositionX = scrollX;
      if (this.floor.body) {
        this.floor.body.updateFromGameObject();
      }
      if (this.ceiling.body) {
        this.ceiling.body.updateFromGameObject();
      }
    }
    Object.values(this.overlays).forEach((overlay) => {
      if (overlay.visible) this.centerOverlay(overlay);
    });
    if (!this.player || !this.isGameStarted || this.isGameOver || this.gameState !== "playing") return;
    const dx = this.PLAYER_SPEED * delta / 1e3;
    this.player.x += dx;
    this.distance += dx;
    this.distanceText.setText(this.levelConfig.texts.distance + Math.floor(this.distance));
    if (this.gravityDown) {
      if (this.player.y > this.FLOOR_Y + this.playerHalfHeight) this.hitObstacle();
    } else {
      if (this.player.y < this.CEILING_Y - this.playerHalfHeight) this.hitObstacle();
    }
  }
};

// ../../../../../../home/user/browser-games-3/s7-flip-jump/_inline0.js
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
    arcade: { gravity: { y: 1e3 }, debug: false }
  },
  scene: FlipJumpScene
});
