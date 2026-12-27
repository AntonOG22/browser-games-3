var __modurl=new URL("bundle.js",document.baseURI).href;

// ../../../../../../home/user/browser-games-3/s7-bubble-pop/mechanics.js
var BubblePopScene = class extends Phaser.Scene {
  constructor() {
    super("BubblePopScene");
    Object.getOwnPropertyNames(Object.getPrototypeOf(this)).forEach((fn) => {
      if (typeof this[fn] === "function") this[fn] = this[fn].bind(this);
    });
    this.cfg = null;
    this.settings = {};
    this.colors = {};
    this.texts = {};
    this.state = "start";
    this.score = 0;
    this.timer = 0;
    this.bubbleGroup = null;
    this.bgImg = null;
    this.images = {};
    this.overlays = {};
    this.bgmSound = null;
    this.hitSound = null;
    this._winButtons = null;
    this.scoreText = null;
    this.timerText = null;
    this.targetText = null;
    this.gameOverlay = null;
    this.scorebar = null;
    this.overlayPositions = {};
  }
  notifyParent(type, data) {
    if (window.parent !== window) {
      window.parent.postMessage({ type, ...data }, "*");
    }
  }
  // --- helpers to read manual positions from config ---
  getPos(overlay, key, defX, defY) {
    const p = this.overlayPositions?.[overlay]?.[key] || {};
    return { x: p.x ?? defX, y: p.y ?? defY };
  }
  preload() {
    const basePath = __modurl.substring(0, __modurl.lastIndexOf("/"));
    this.load.json("levelConfig", `${basePath}/config.json`);
    this.load.once("filecomplete-json-levelConfig", () => {
      this.cfg = this.cache.json.get("levelConfig");
      if (this.cfg.images1) {
        for (const [key, url] of Object.entries(this.cfg.images1)) {
          const full = url.startsWith("http") ? url : `${basePath}/${url}`;
          this.load.image(key, full);
        }
      }
      if (this.cfg.ui) {
        for (const [key, url] of Object.entries(this.cfg.ui)) {
          const full = url.startsWith("http") ? url : `${basePath}/${url}`;
          this.load.image(key, full);
        }
      }
      if (this.cfg.images2) {
        for (const [key, url] of Object.entries(this.cfg.images2)) {
          const full = url.startsWith("http") ? url : `${basePath}/${url}`;
          this.load.image(key, full);
        }
      }
      if (this.cfg.audio) {
        Object.entries(this.cfg.audio).forEach(([key, url]) => {
          const path = url.startsWith("http") ? url : `${basePath}/${url}`;
          this.load.audio(key, path);
        });
      }
      this.load.start();
    });
  }
  create() {
    this.cfg = this.cfg || this.cache.json.get("levelConfig");
    this.settings = this.cfg.game;
    this.colors = this.cfg.colors;
    this.texts = this.cfg.texts || {};
    this.W = this.cfg.orientation.width;
    this.H = this.cfg.orientation.height;
    this.images = this.cfg.images2 || {};
    this.overlayPositions = this.cfg.overlayPositions || {};
    if (this.images.background && this.sys.textures.exists("background")) {
      this.bgImg = this.add.image(this.W / 2, this.H / 2, "background").setDisplaySize(this.W, this.H).setDepth(-1);
    } else {
      this.sys.cameras.main.setBackgroundColor(this.colors.background);
    }
    if (!this.bgmSound) {
      this.bgmSound = this.sound.add("bgm", { loop: true, volume: 0.5 });
    }
    if (!this.bgmSound.isPlaying) this.bgmSound.play();
    this.createOverlay("start");
    this.createOverlay("win");
    this.createOverlay("gameover");
    this.createGameOverlay();
    this.showOverlay("start");
  }
  // --------- Overlay Factory ------------
  createOverlay(type) {
    this._winButtons = null;
    if (this.overlays[type]) this.overlays[type].destroy();
    const cx = this.W / 2, cy = this.H / 2;
    const dims = {
      start: { imgScaleX: 0.85, imgScaleY: 0.95, rectW: this.W * 0.9, rectH: this.H * 0.62 },
      win: { imgScaleX: 0.65, imgScaleY: 0.8, rectW: this.W * 0.78, rectH: this.H * 0.5 },
      gameover: { imgScaleX: 0.6, imgScaleY: 0.7, rectW: this.W * 0.74, rectH: this.H * 0.44 }
    };
    const d = dims[type] || dims.start;
    let overlayKey, buttonKey, buttonHandler, buttonText, msgText, msgScore;
    if (type === "start") {
      overlayKey = "start_overlay";
      buttonKey = "button_play";
      buttonHandler = () => {
        this.showOverlay("playing");
        this.startGame();
      };
      buttonText = this.texts.tapToStart || "";
      msgText = this.texts.title || "";
      msgScore = this.texts.subtitle || "";
    } else if (type === "win") {
      overlayKey = "levelcomplete_overlay";
      msgText = this.texts.levelComplete || "You Win!";
      msgScore = this.texts.score ? this.texts.score.replace("{score}", 0) : "";
      const nextPos = this.getPos("win", "nextButton", cx + 225, cy + 330);
      const replayPos = this.getPos("win", "replayButton", cx - 225, cy + 330);
      const nextBtn = this.add.image(nextPos.x, nextPos.y, "next").setOrigin(0.5).setInteractive({ useHandCursor: true });
      nextBtn.on("pointerdown", () => {
        this.showOverlay("playing");
        this.notifyParent("sceneComplete", { result: "win" });
      });
      const replayBtn = this.add.image(replayPos.x, replayPos.y, "replay_level").setOrigin(0.5).setInteractive({ useHandCursor: true });
      replayBtn.on("pointerdown", () => {
        if (this.bgmSound) {
          this.bgmSound.stop();
          this.bgmSound.play();
        }
        this.showOverlay("playing");
        this.startGame();
      });
      this._winButtons = [nextBtn, replayBtn];
    } else if (type === "gameover") {
      overlayKey = "gameover_overlay";
      buttonKey = "replay";
      buttonHandler = () => {
        if (this.bgmSound) {
          this.bgmSound.stop();
          this.bgmSound.play();
        }
        this.showOverlay("playing");
        this.startGame();
      };
      buttonText = this.texts.tryAgain || "";
      msgText = this.texts.gameOver || "Try Again!";
      msgScore = this.texts.score ? this.texts.score.replace("{score}", 0) : "";
    }
    const container = this.add.container(0, 0).setDepth(100);
    if (overlayKey && this.sys.textures.exists(overlayKey)) {
      const bg = this.add.image(cx, cy, overlayKey).setScale(0.55, 0.8).setOrigin(0.5);
      container.add(bg);
    } else {
      const bg = this.add.rectangle(cx, cy, d.rectW, d.rectH, 15658734, 0.98).setStrokeStyle(4, 8947848);
      container.add(bg);
    }
    const mainText = this.add.text(cx, cy, msgText, {
      font: "50px outfit",
      color: "#fcf9f9ff"
    }).setOrigin(0.5);
    container.add(mainText);
    if (type !== "start") {
      const scoreText = this.add.text(cx, cy + 70, msgScore, {
        font: "50px outfit",
        color: "white"
      }).setOrigin(0.5);
      if (type === "win") this.finalScoreText = scoreText;
      if (type === "gameover") this.finalScoreText2 = scoreText;
      container.add(scoreText);
    } else {
      const howToPlayLabel = this.add.text(cx, cy - 250, this.texts.how_to_play || "How to Play", {
        font: "70px outfit",
        color: "#fffbfbff"
      }).setOrigin(0.5);
      container.add(howToPlayLabel);
      const subtitle = this.add.text(cx - 200, cy + 4, msgScore, {
        font: "50px outfit",
        color: "white"
      }).setOrigin(0.5);
      container.add(subtitle);
      if (this.sys.textures.exists("bubble")) {
        const bu = this.add.image(520, 960, "bubble").setScale(0.2);
        container.add(bu);
      }
    }
    if (type === "start") {
      const { x: btnX, y: btnY } = this.getPos("start", "playButton", cx, cy + 650);
      const { x: lblX, y: lblY } = this.getPos("start", "playLabel", cx, btnY - 100);
      if (buttonKey && this.sys.textures.exists(buttonKey)) {
        const btn = this.add.image(btnX, btnY, buttonKey).setOrigin(0.5).setInteractive({ useHandCursor: true });
        btn.on("pointerdown", buttonHandler);
        container.add(btn);
      } else {
        const btn = this.add.rectangle(btnX, btnY, 220, 64, 3769855, 1).setInteractive({ useHandCursor: true });
        btn.on("pointerdown", buttonHandler);
        container.add(btn);
      }
      const label = this.add.text(lblX, lblY, this.texts.tapToStart || "", {
        font: "bold 30px Arial",
        color: "#fff"
      }).setOrigin(0.5);
      container.add(label);
    }
    if (type === "gameover") {
      const { x: btnX, y: btnY } = this.getPos("gameover", "replayButton", cx, cy + 250);
      if (buttonKey && this.sys.textures.exists(buttonKey)) {
        const btn = this.add.image(btnX, btnY + 100, buttonKey).setOrigin(0.5).setInteractive({ useHandCursor: true });
        btn.on("pointerdown", buttonHandler);
        container.add(btn);
      } else {
        const btn = this.add.rectangle(btnX, btnY, 220, 64, 3769855, 1).setInteractive({ useHandCursor: true });
        btn.on("pointerdown", buttonHandler);
        container.add(btn);
      }
    }
    if (type === "win" && this._winButtons) {
      this._winButtons.forEach((btn) => container.add(btn));
    }
    container.setVisible(false);
    this.overlays[type] = container;
  }
  showOverlay(state) {
    this.state = state;
    for (let k in this.overlays) this.overlays[k].setVisible(false);
    if (this.overlays[state]) this.overlays[state].setVisible(true);
    if (this.gameOverlay) this.gameOverlay.setVisible(state === "playing");
    if (state !== "playing" && this.bubbleGroup) {
      this.bubbleGroup.clear(true, true);
    }
  }
  //--- HUD Overlay ---
  createGameOverlay() {
    const { W, texts, colors } = this;
    const targetCount = this.settings.winPopCount;
    this.scorebar = this.add.image(540, 70, "scorebar");
    this.scorebar1 = this.add.image(180, 70, "scorebar");
    this.scorebar2 = this.add.image(900, 70, "scorebar");
    this.gameOverlay = this.add.container(0, 0).setDepth(10);
    this.scoreText = this.add.text(
      70,
      45,
      (texts.score || "Score: {score}").replace("{score}", 0),
      { font: "50px outfit", color: colors.score }
    );
    this.targetText = this.add.text(
      W - 70,
      45,
      (texts.target || "Target: {target}").replace("{target}", targetCount),
      { font: "50px outfit", color: colors.lives || colors.timer || "#ffffff" }
      // reuse palette
    ).setOrigin(1, 0);
    this.timerText = this.add.text(
      this.W / 2,
      45,
      (texts.timer || "Time: {timer}").replace("{timer}", this.settings.gameTime),
      { font: "50px outfit", color: colors.timer }
    ).setOrigin(0.5, 0);
    this.gameOverlay.add([this.scorebar, this.scorebar1, this.scorebar2, this.scoreText, this.targetText, this.timerText]);
    this.gameOverlay.setVisible(false);
  }
  startGame() {
    this.score = 0;
    this.timer = this.settings.gameTime;
    this.gameOver = false;
    if (this.scoreText?.setText) {
      this.scoreText.setText((this.texts.score || "Score: {score}").replace("{score}", 0));
    }
    if (this.timerText?.setText) {
      this.timerText.setText((this.texts.timer || "Time: {timer}").replace("{timer}", this.timer));
    }
    if (this.targetText?.setText) {
      this.targetText.setText((this.texts.target || "Target: {target}").replace("{target}", this.settings.winPopCount));
    }
    if (this.bubbleGroup) this.bubbleGroup.clear(true, true);
    this.bubbleGroup = this.add.group();
    this.input.on("pointerdown", this.checkBubblePop, this);
    this.spawnTimer?.remove();
    this.spawnTimer = this.time.addEvent({
      delay: this.settings.spawnInterval,
      callback: this.spawnBubble,
      callbackScope: this,
      loop: true
    });
    this.timerEvent?.remove();
    this.timerEvent = this.time.addEvent({
      delay: 1e3,
      callback: () => {
        if (this.state !== "playing") return;
        this.timer--;
        if (this.timerText?.setText)
          this.timerText.setText((this.texts.timer || "Time: {timer}").replace("{timer}", this.timer));
        if (this.timer <= 0) this.endGame(true);
      },
      callbackScope: this,
      loop: true
    });
    this.showOverlay("playing");
  }
  // --- Always use bubble.png image ---
  spawnBubble() {
    if (this.state !== "playing") return;
    const rmin = this.settings.bubbleRadiusMin, rmax = this.settings.bubbleRadiusMax;
    const radius = Phaser.Math.Between(rmin, rmax);
    const x = Phaser.Math.Between(radius + 16, this.W - radius - 16);
    const speed = Phaser.Math.Between(this.settings.bubbleSpeedMin, this.settings.bubbleSpeedMax);
    if (!this.sys.textures.exists("bubble")) return;
    const bubble = this.add.image(x, this.H + radius + 4, "bubble").setDisplaySize(radius * 3.3, radius * 3.3).setDepth(1);
    bubble.radius = radius;
    bubble.speed = speed;
    bubble.isPopped = false;
    this.bubbleGroup.add(bubble);
  }
  checkBubblePop(pointer) {
    if (this.state !== "playing" || this.gameOver) return;
    this.bubbleGroup.getChildren().forEach((bubble) => {
      if (bubble.isPopped) return;
      const dx = pointer.x - bubble.x;
      const dy = pointer.y - bubble.y;
      if (dx * dx + dy * dy <= bubble.radius * bubble.radius) {
        bubble.isPopped = true;
        this.sys.tweens.add({
          targets: bubble,
          scaleX: 1.5,
          scaleY: 1.5,
          alpha: 0,
          duration: 190,
          onComplete: () => {
            bubble.destroy();
          }
        });
        if (!this.hitSound) this.hitSound = this.sound.add("hit", { volume: 1 });
        this.hitSound.play();
        this.score++;
        this.scoreText.setText((this.texts.score || "Score: {score}").replace("{score}", this.score));
        if (this.score >= this.settings.winPopCount) {
          this.endGame(true);
        }
      }
    });
  }
  endGame() {
    this.gameOver = true;
    this.spawnTimer && this.spawnTimer.remove();
    this.timerEvent && this.timerEvent.remove();
    this.input.off("pointerdown", this.checkBubblePop, this);
    this.time.delayedCall(500, () => {
      const reachedTarget = this.score >= this.settings.winPopCount;
      if (reachedTarget) {
        if (this.finalScoreText) this.finalScoreText.setText((this.texts.score || "Score: {score}").replace("{score}", this.score));
        this.showOverlay("win");
      } else {
        if (this.finalScoreText2) this.finalScoreText2.setText((this.texts.score || "Score: {score}").replace("{score}", this.score));
        this.showOverlay("gameover");
      }
    });
  }
  update(time, delta) {
    if (this.state !== "playing" || !this.bubbleGroup) return;
    this.bubbleGroup.getChildren().forEach((bubble) => {
      if (bubble.isPopped) return;
      bubble.y -= bubble.speed * (delta / 1e3);
      if (bubble.y + bubble.radius < 0) {
        bubble.isPopped = true;
        bubble.destroy();
      }
    });
  }
};

// ../../../../../../home/user/browser-games-3/s7-bubble-pop/_inline0.js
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
    arcade: { gravity: { y: 1e3 } }
  },
  scene: BubblePopScene
});
