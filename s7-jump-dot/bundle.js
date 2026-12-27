var __modurl=new URL("bundle.js",document.baseURI).href;

// ../../../../../../home/user/browser-games-3/s7-jump-dot/mechanics.js
var JumpDotScene = class extends Phaser.Scene {
  constructor() {
    super("JumpDotScene");
    Object.getOwnPropertyNames(Object.getPrototypeOf(this)).forEach((fn) => {
      if (typeof this[fn] === "function") this[fn] = this[fn].bind(this);
    });
    this.player = null;
    this.cursors = null;
    this.obstacles = null;
    this.flipSide = false;
    this.score = 0;
    this.scoreText = null;
    this.gameOver = false;
    this.GAME_WIDTH = 1080;
    this.GAME_HEIGHT = 1920;
    this.bounceHeight = 100;
    this.bounceSpeed = 5;
    this.obstacleTimer = 0;
    this.obstacleInterval = 1500;
  }
  notifyParent(type, data) {
    if (window.parent !== window) {
      window.parent.postMessage({ type, ...data }, "*");
    }
  }
  preload() {
    const basePath = __modurl.substring(0, __modurl.lastIndexOf("/"));
    const resolveUrl = (u) => {
      if (!u) return u;
      if (/^(https?:)?\/\//i.test(u) || /^data:/i.test(u)) return u;
      return `${basePath}/${u}`;
    };
    this.load.json("levelConfig", `${basePath}/config.json`);
    this.load.once("filecomplete-json-levelConfig", () => {
      const cfg = this.cache.json.get("levelConfig") || {};
      if (cfg.images1) {
        Object.entries(cfg.images1).forEach(([key, url]) => {
          this.load.image(key, resolveUrl(url));
        });
      }
      if (cfg.images2) {
        Object.entries(cfg.images2).forEach(([key, url]) => {
          this.load.image(key, resolveUrl(url));
        });
      }
      if (cfg.ui) {
        Object.entries(cfg.ui).forEach(([key, url]) => {
          this.load.image(key, resolveUrl(url));
        });
      }
      if (cfg.audio) {
        for (const [key, url] of Object.entries(cfg.audio)) {
          this.load.audio(key, resolveUrl(url));
        }
      }
      const playerPath = cfg.images1 && cfg.images1.player || cfg.images2 && cfg.images2.player || cfg.ui && cfg.ui.player || "assets/player.png";
      this.load.image("player", resolveUrl(playerPath));
      this.load.start();
    });
  }
  // key lookup with {var} interpolation and safe fallback
  _t(key, fallback, vars = {}) {
    const src = (this.i18n && this.i18n[key]) ?? fallback ?? "";
    return src.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`);
  }
  create() {
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("portrait-primary").catch(() => {
      });
    }
    const cfg = this.cache.json.get("levelConfig") || {};
    this.i18n = cfg.texts || {};
    const mechanics = cfg.mechanics || {};
    this.GAME_WIDTH = cfg.orientation?.width || 1080;
    this.GAME_HEIGHT = cfg.orientation?.height || 1920;
    this.bounceHeight = mechanics.bounceHeight ?? 100;
    this.bounceSpeed = mechanics.bounceSpeed ?? 500;
    this.obstacleInterval = mechanics.obstacleInterval ?? 1500;
    this.obstacleVelocityBase = mechanics.obstacleVelocityBase ?? 400;
    this.obstacleVelocityPerScore = mechanics.obstacleVelocityPerScore ?? 5;
    this.targetScore = mechanics.targetScore ?? 20;
    this.score = 0;
    this.gameOver = false;
    this.obstacleInterval = 1500;
    this.obstacleTimer = 0;
    this.flipSide = false;
    this.bg = this.add.image(this.GAME_WIDTH / 2, this.GAME_HEIGHT / 2, "background").setDepth(0).setOrigin(0.5);
    this.bgm = this.sound.add("bgm", { loop: true, volume: 0.5 });
    this.bgm?.play();
    this.scoreText = this.add.text(
      170,
      33,
      `${this._t("ui.score", "Score")}: 0`,
      { font: "bold 50px outfit", color: "#0c0a0aff", align: "center" }
    ).setOrigin(0.5, 0).setDepth(10);
    this.targettext = this.add.text(
      880,
      33,
      `${this._t("ui.target", "Target")}: ${this.targetScore}`,
      { font: "bold 50px outfit", color: "#000000ff", align: "center" }
    ).setOrigin(0.5, 0).setDepth(10);
    this.player = this.add.image(200, this.GAME_HEIGHT - 300, "player").setOrigin(0.5, 1).setScale(1.5);
    this.physics.add.existing(this.player);
    this.player.body.setAllowGravity(false);
    this.player.body.setImmovable(true);
    this.playerBounce = this.sys.tweens.add({
      targets: this.player,
      y: `-=${this.bounceHeight}`,
      yoyo: true,
      duration: 500,
      repeat: -1,
      ease: "Sine.easeInOut"
    });
    this.player.setVisible(false);
    this.playerBounce.pause();
    this.obstacles = this.physics.add.group();
    this.input.on("pointerdown", () => {
      if (this.gameOver || this.scenePaused) return;
      this.flipSide = !this.flipSide;
      const newX = this.flipSide ? this.GAME_WIDTH - 200 : 200;
      this.sys.tweens.add({
        targets: this.player,
        x: newX,
        duration: 150,
        ease: "Power2"
      });
    });
    this.physics.add.overlap(this.player, this.obstacles, () => this.endGame(), null, this);
    this.createUI();
    this.scenePaused = true;
    this.showHowToPlay();
  }
  createUI() {
    this.textBox = this.add.image(170, 65, "scorebar").setScrollFactor(0).setDepth(9).setScale(1).setOrigin(0.5);
    this.textBox1 = this.add.image(870, 65, "scorebar").setScrollFactor(0).setDepth(9).setScale(1).setOrigin(0.5);
  }
  hideHUD(hide = true) {
    const items = [this.scoreText, this.targettext, this.textBox, this.textBox1];
    items.forEach((it) => it && it.setVisible(!hide));
  }
  showBackdrop(key, alpha = 1) {
    if (this.backdrop) this.backdrop.destroy();
    const textureKey = this.textures.exists(key) ? key : "background";
    this.backdrop = this.add.image(this.GAME_WIDTH / 2, this.GAME_HEIGHT / 2, textureKey).setOrigin(0.5).setDepth(9).setAlpha(0);
    this.sys.tweens.add({
      targets: this.backdrop,
      alpha,
      duration: 250,
      ease: "Power2"
    });
  }
  showHowToPlay() {
    this.htpOverlay = this.add.image(this.GAME_WIDTH / 2, this.GAME_HEIGHT / 2, "htpbox").setScale(0.55, 0.7).setDepth(20).setOrigin(0.5);
    this.htp = this.add.text(
      this.GAME_WIDTH / 2 - 200,
      740,
      this._t("menu.title", "How to Play"),
      {
        font: "70px outfit",
        fill: "#fff",
        align: "center"
      }
    ).setDepth(1001);
    this.dodge = this.add.image(this.GAME_WIDTH / 2 - 150, this.GAME_HEIGHT / 2 + 130, "object_to_avoid").setScale(0.26).setDepth(1001);
    this.dodgetext = this.add.text(
      this.GAME_WIDTH / 2 - 410,
      this.GAME_HEIGHT / 2 + 100,
      this._t("menu.avoid", "Avoid:"),
      {
        font: "50px outfit",
        fill: "#fff",
        align: "center"
      }
    ).setDepth(1001);
    this.text = this.add.text(
      this.GAME_WIDTH / 2 - 25,
      this.GAME_HEIGHT / 2 - 10,
      this._t("menu.instructions", "Tap left or right to switch positions."),
      {
        font: "50px outfit",
        fill: "#fff",
        align: "left",
        lineSpacing: 13
      }
    ).setOrigin(0.5).setDepth(21);
    const playBtn = this.add.image(this.GAME_WIDTH / 2, this.GAME_HEIGHT / 2 + 450, "playbtn").setDepth(21).setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      this.htpOverlay.destroy();
      this.htp.destroy();
      this.dodge.destroy();
      this.dodgetext.destroy();
      this.text.destroy();
      playBtn.destroy();
      this.player.setVisible(true);
      this.playerBounce?.resume();
      this.scenePaused = false;
    });
  }
  update(time, delta) {
    if (this.scenePaused || this.gameOver) return;
    this.obstacleTimer += delta;
    if (this.obstacleTimer > this.obstacleInterval) {
      this.spawnObstacle();
      this.obstacleTimer = 0;
      if (this.obstacleInterval > 500) this.obstacleInterval -= 20;
    }
    this.obstacles.getChildren().forEach((ob) => {
      if (ob.y > this.GAME_HEIGHT + 100) {
        ob.destroy();
        this.score += 1;
        this.collect = this.sound.add("collect", { loop: false, volume: 0.9 });
        this.collect?.play();
        this.scoreText.setText(`${this._t("ui.score", "Score")}: ${this.score}`);
        if (this.score >= this.targetScore && !this.gameOver) {
          this.winGame();
        }
      }
    });
  }
  spawnObstacle() {
    const x = Phaser.Math.Between(100, this.GAME_WIDTH - 100);
    const obstacle = this.add.image(x, -50, "object_to_avoid").setScale(0.5);
    this.physics.add.existing(obstacle);
    obstacle.body.setVelocityY(400 + this.score * 5);
    obstacle.body.setImmovable(true);
    this.obstacles.add(obstacle);
  }
  endGame() {
    this.sound.add("collision", { volume: 3 }).play();
    this.gameOver = true;
    this.sys.cameras.main.shake(300, 0.02);
    this.physics.pause();
    this.hideHUD(true);
    this.bg?.setVisible(false);
    this.showBackdrop("ovrbg");
    this.add.image(this.GAME_WIDTH / 2, this.GAME_HEIGHT / 2, "ovrbox").setScale(0.5, 0.4).setDepth(10).setOrigin(0.5);
    this.add.text(540, 880, "Game Over", {
      font: "70px outfit",
      fill: "#fff",
      align: "center"
    }).setOrigin(0.5).setDepth(11);
    this.add.text(
      this.GAME_WIDTH / 2,
      this.GAME_HEIGHT / 2 + 70,
      this._t("over.score", "Your Score: {score}", { score: this.score }),
      {
        font: "50px outfit",
        fill: "#fff",
        align: "center"
      }
    ).setOrigin(0.5).setDepth(11);
    this.add.image(this.GAME_WIDTH / 2, this.GAME_HEIGHT / 2 + 330, "replay").setDepth(11).setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      this.bgm?.stop();
      this.scene.restart();
    });
  }
  winGame() {
    this.gameOver = true;
    this.physics.pause();
    this.hideHUD(true);
    this.bg?.setVisible(false);
    this.showBackdrop("winbg");
    this.add.image(this.GAME_WIDTH / 2, this.GAME_HEIGHT / 2, "lvlbox").setScale(0.5, 0.3).setDepth(10).setOrigin(0.5);
    this.add.text(this.GAME_WIDTH / 2, this.GAME_HEIGHT / 2, "Level Completed", {
      font: "70px outfit",
      fill: "#fff",
      align: "center"
    }).setOrigin(0.5).setDepth(11);
    this.add.image(this.GAME_WIDTH / 2 - 235, this.GAME_HEIGHT / 2 + 250, "lvl_replay").setDepth(11).setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      this.bgm?.stop();
      this.scene.restart();
    });
    this.add.image(this.GAME_WIDTH / 2 + 235, this.GAME_HEIGHT / 2 + 250, "next").setDepth(11).setInteractive({ useHandCursor: true }).on("pointerdown", () => this.notifyParent("sceneComplete", { result: "win" }));
  }
};

// ../../../../../../home/user/browser-games-3/s7-jump-dot/_inline0.js
var payload = JSON.stringify({ type: "orientation", value: "portrait" });
if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
  window.ReactNativeWebView.postMessage(payload);
} else if (window.parent) {
  window.parent.postMessage(payload, "*");
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 1080,
  height: 1920,
  parent: "game",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    parent: "game-container"
  },
  physics: {
    default: "arcade",
    arcade: {
      gravity: { y: 1e3 },
      debug: false
    }
  },
  scene: JumpDotScene
});
