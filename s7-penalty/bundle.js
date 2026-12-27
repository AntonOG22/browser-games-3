var __modurl=new URL("bundle.js",document.baseURI).href;

// ../../../../../../home/user/browser-games-3/s7-penalty/gamescene.js
var GameScene = class extends Phaser.Scene {
  constructor() {
    super("GameScene");
    this.cfg = null;
    this.W = 1080;
    this.H = 1920;
    this.field = null;
    this.goal = null;
    this.keeper = null;
    this.ball = null;
    this.ui = {
      scoreText: null,
      roundText: null,
      statusText: null,
      timerText: null
    };
    this.playerScore = 0;
    this.cpuScore = 0;
    this.round = 1;
    this.totalRounds = 5;
    this.inSuddenDeath = false;
    this.turn = "PLAYER_AIM";
    this.aimIndex = 0;
    this.diveIndex = 0;
    this.inputFlags = { left: false, right: false, action: false };
    this.controls = { left: null, right: null, action: null };
    this.turnDeadline = 0;
    this.turnTimeMs = 6e3;
    this.sfx = { bgm: null, kick: null, save: null, goal: null, miss: null };
    this.busy = false;
  }
  preload() {
    const cfg = this.registry.get("cfg") || {};
    this.cfg = cfg;
    if (cfg.images) {
      for (const [key, url] of Object.entries(cfg.images)) {
        if (url && typeof url === "string") {
          this.load.image(key, url);
        }
      }
    }
    if (cfg.spritesheets) {
      for (const [key, meta] of Object.entries(cfg.spritesheets)) {
        if (meta && meta.url) {
          this.load.spritesheet(key, meta.url, {
            frameWidth: meta.frameWidth || 64,
            frameHeight: meta.frameHeight || 64,
            endFrame: (meta.frames || 0) - 1
          });
        }
      }
    }
    if (cfg.audio) {
      for (const [key, url] of Object.entries(cfg.audio)) {
        if (url) this.load.audio(key, url);
      }
    }
  }
  create() {
    const gcfg = this.sys.game.config;
    this.W = gcfg.width;
    this.H = gcfg.height;
    const cfg = this.cfg || {};
    this.totalRounds = cfg.gameplay && cfg.gameplay.rounds || 5;
    this.turnTimeMs = cfg.gameplay && cfg.gameplay.turnTimeMs || 6e3;
    this.field = this._spriteOrRect(
      cfg.images && cfg.images.background ? "background" : null,
      this.W * 0.5,
      this.H * 0.5,
      this.W,
      this.H,
      736523
    );
    const goalW = cfg.gameplay && cfg.gameplay.goalWidth || 800;
    const goalH = cfg.gameplay && cfg.gameplay.goalHeight || 280;
    this.goal = this._spriteOrRect(
      cfg.images && cfg.images.goal ? "goal" : null,
      this.W * 0.5,
      this.H * 0.18,
      goalW,
      goalH,
      16777215
    );
    const keeperW = cfg.gameplay && cfg.gameplay.keeperWidth || 300;
    const keeperH = cfg.gameplay && cfg.gameplay.keeperHeight || 180;
    this.keeper = this._spriteOrRect(
      cfg.images && cfg.images.goalkeeper ? "goalkeeper" : null,
      this.W * 0.5,
      this.goal.y + goalH * 0.05,
      keeperW,
      keeperH,
      3355647
    );
    this._drawSpot();
    this._createGameplayUI();
    this._initAudio();
    this._createControls();
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    if (this.sfx.bgm && !this.sfx.bgm.isPlaying) {
      this.sfx.bgm.setLoop(true);
      this.sfx.bgm.play({ volume: 0.5 });
    }
    this._setTurn("PLAYER_AIM");
  }
  update(time, delta) {
    if (!this.busy) {
      if (Phaser.Input.Keyboard.JustDown(this.cursors.left)) this._pressLeft();
      if (Phaser.Input.Keyboard.JustDown(this.cursors.right)) this._pressRight();
      if (Phaser.Input.Keyboard.JustDown(this.keySpace)) this._pressAction();
    }
    if (!this.busy && this.turnDeadline && time > this.turnDeadline) {
      this._autoCommit();
    }
  }
  // ---------------------------
  // Turn / Flow
  // ---------------------------
  _setTurn(newTurn) {
    this.turn = newTurn;
    this.busy = false;
    this.turnDeadline = this.time.now + this.turnTimeMs;
    switch (newTurn) {
      case "PLAYER_AIM":
        this.aimIndex = 0;
        this._setStatus("Your Shot: Choose Aim (\u25C0 / \u25B6), Space to Kick");
        break;
      case "PLAYER_SHOT":
        this.busy = true;
        this._executeShot("player", this.aimIndex);
        break;
      case "CPU_AIM":
        this.diveIndex = 0;
        this._setStatus("Defend: Choose Dive (\u25C0 / \u25B6), Space to Dive");
        break;
      case "CPU_SHOT":
        this.busy = true;
        const cpuAim = this._randLane();
        this._executeShot("cpu", cpuAim);
        break;
    }
    this._updateUI();
  }
  _nextTurn(afterDelay = 900) {
    this.time.delayedCall(afterDelay, () => {
      if (this.turn === "PLAYER_SHOT") {
        this._setTurn("CPU_AIM");
      } else if (this.turn === "CPU_SHOT") {
        const pairDone = true;
        if (pairDone) {
          if (!this.inSuddenDeath && this.round < this.totalRounds) {
            this.round += 1;
            this._setTurn("PLAYER_AIM");
          } else {
            if (!this.inSuddenDeath && this.round >= this.totalRounds && this.playerScore === this.cpuScore) {
              this.inSuddenDeath = true;
              this._setStatus("Sudden Death! Your Shot.");
              this._setTurn("PLAYER_AIM");
            } else {
              if (this.inSuddenDeath && this.playerScore === this.cpuScore) {
                this.round += 1;
                this._setTurn("PLAYER_AIM");
              } else {
                this._finishMatch();
              }
            }
          }
        }
      }
    });
  }
  _finishMatch() {
    const playerWon = this.playerScore > this.cpuScore;
    if (playerWon) {
      this._setStatus("You Win!");
      this.time.delayedCall(900, () => this.scene.start("WinScene"));
    } else {
      this._setStatus("You Lose!");
      this.time.delayedCall(900, () => this.scene.start("GameOverScene"));
    }
  }
  // ---------------------------
  // Shot Execution
  // ---------------------------
  _executeShot(shooter, aimLane) {
    const diff = (this.cfg.gameplay && this.cfg.gameplay.cpuSaveBias) ?? 0.4;
    let keeperGuessLane = 0;
    if (shooter === "player") {
      const willGuessRight = Math.random() < diff;
      keeperGuessLane = willGuessRight ? aimLane : this._randLaneExcept(aimLane);
    } else {
      keeperGuessLane = this.diveIndex;
    }
    this._keeperDiveTo(keeperGuessLane);
    const spotY = this.H * 0.82;
    const spotX = this.W * 0.5;
    const target = this._laneTarget(aimLane);
    if (this.ball) {
      this.ball.destroy();
      this.ball = null;
    }
    const ballKey = this.cfg.images && this.cfg.images.ball ? "ball" : null;
    this.ball = this._spriteOrRect(ballKey, spotX, spotY, 90, 90, 16777215);
    if (this.sfx.kick) this.sfx.kick.play({ volume: 0.9 });
    const flightMs = this.cfg.gameplay && this.cfg.gameplay.ballFlightMs || 700;
    this.tweens.add({
      targets: this.ball,
      x: target.x,
      y: target.y,
      duration: flightMs,
      ease: "Quad.easeOut",
      onComplete: () => {
        const isSave = keeperGuessLane === aimLane;
        if (isSave) {
          if (this.sfx.save) this.sfx.save.play({ volume: 0.8 });
          this._flashGoal(16729156);
          this._setStatus(shooter === "player" ? "Saved by CPU!" : "You Saved It!");
          this.tweens.add({ targets: this.ball, y: this.ball.y + 60, duration: 200, ease: "Sine.easeIn" });
        } else {
          if (this.sfx.goal) this.sfx.goal.play({ volume: 0.9 });
          this._flashGoal(65382);
          this._setStatus("GOAL!");
          if (shooter === "player") this.playerScore += 1;
          else this.cpuScore += 1;
        }
        this._keeperReset();
        this.time.delayedCall(450, () => {
          if (this.ball) {
            this.ball.destroy();
            this.ball = null;
          }
        });
        this.busy = false;
        if (shooter === "player") {
          this._setTurn("CPU_AIM");
        } else {
          this._setTurn("CPU_SHOT");
        }
        if (shooter === "player") {
        } else {
          this._nextTurn(650);
        }
        this._updateUI();
      }
    });
    if (shooter === "player") this.turn = "PLAYER_SHOT";
    else this.turn = "CPU_SHOT";
  }
  // ---------------------------
  // Helpers: Keeper, Aim/Dive, Lanes
  // ---------------------------
  _laneTarget(idx) {
    const topY = this.goal.y + (this.goal.displayHeight ? this.goal.displayHeight * -0.1 : -20);
    const spreadX = this.cfg.gameplay && this.cfg.gameplay.laneSpreadX || 260;
    return { x: this.W * 0.5 + idx * spreadX, y: topY + 120 };
  }
  _keeperSpot(idx) {
    const baseY = this.goal.y + (this.goal.displayHeight ? this.goal.displayHeight * 0.05 : 30);
    const spreadX = this.cfg.gameplay && this.cfg.gameplay.laneSpreadX || 260;
    return { x: this.W * 0.5 + idx * spreadX * 0.9, y: baseY };
  }
  _keeperDiveTo(idx) {
    const p = this._keeperSpot(idx);
    const dur = this.cfg.gameplay && this.cfg.gameplay.keeperDiveMs || 350;
    this.tweens.add({
      targets: this.keeper,
      x: p.x,
      y: p.y,
      duration: dur,
      ease: "Sine.easeOut"
    });
  }
  _keeperReset() {
    const p = this._keeperSpot(0);
    const dur = this.cfg.gameplay && this.cfg.gameplay.keeperResetMs || 250;
    this.tweens.add({
      targets: this.keeper,
      x: p.x,
      y: p.y,
      duration: dur,
      ease: "Sine.easeIn"
    });
  }
  _randLane() {
    const r = Math.random();
    return r < 0.3333 ? -1 : r < 0.6666 ? 0 : 1;
  }
  _randLaneExcept(except) {
    const options = [-1, 0, 1].filter((v) => v !== except);
    return options[Math.floor(Math.random() * options.length)];
  }
  _drawSpot() {
    const g = this.add.graphics();
    g.fillStyle(16777215, 0.9);
    const x = this.W * 0.5, y = this.H * 0.82;
    g.fillCircle(x, y, 6);
    g.lineStyle(2, 16777215, 0.6);
    g.strokeCircle(x, y, 22);
  }
  _flashGoal(color = 16777215) {
    const g = this.add.graphics();
    g.fillStyle(color, 0.25);
    const w = this.goal.displayWidth || 800;
    const h = (this.goal.displayHeight || 250) * 0.5;
    g.fillRect(this.goal.x - w * 0.5, this.goal.y - h * 0.8, w, h);
    this.time.delayedCall(150, () => g.destroy());
  }
  // ---------------------------
  // UI
  // ---------------------------
  _createGameplayUI() {
    const style = {
      fontFamily: this.cfg.font && this.cfg.font.family || "system-ui",
      fontSize: "40px",
      color: "#ffffff"
    };
    this.ui.scoreText = this.add.text(24, 24, "", style).setOrigin(0, 0).setDepth(10);
    this.ui.roundText = this.add.text(this.W - 24, 24, "", style).setOrigin(1, 0).setDepth(10);
    this.ui.statusText = this.add.text(this.W * 0.5, this.H * 0.08, "", {
      ...style,
      fontSize: "44px",
      color: "#fffd93"
    }).setOrigin(0.5, 0.5).setDepth(10);
    this.ui.timerText = this.add.text(this.W * 0.5, this.H * 0.12, "", {
      ...style,
      fontSize: "32px",
      color: "#a6c6ff"
    }).setOrigin(0.5, 0.5).setDepth(10);
    this._updateUI();
  }
  _setStatus(msg) {
    if (this.ui.statusText) this.ui.statusText.setText(msg);
  }
  _updateUI() {
    if (this.ui.scoreText) {
      this.ui.scoreText.setText(`Score  You ${this.playerScore} : ${this.cpuScore} CPU`);
    }
    const rndTxt = this.inSuddenDeath ? `Sudden Death (R${this.round})` : `Round ${this.round}/${this.totalRounds}`;
    if (this.ui.roundText) this.ui.roundText.setText(rndTxt);
    if (this.turnDeadline) {
      const rem = Math.max(0, Math.ceil((this.turnDeadline - this.time.now) / 1e3));
      this.ui.timerText.setText(`Time: ${rem}s`);
    } else {
      this.ui.timerText.setText("");
    }
  }
  // ---------------------------
  // Input: Buttons + Keyboard
  // ---------------------------
  _createControls() {
    const cfg = this.cfg || {};
    const leftKey = "left";
    const rightKey = "right";
    const actionKey = "action";
    const makeBtn = (key, x, y) => {
      const size = 160;
      const s = this._spriteOrRect(
        cfg.images && cfg.images[key] ? key : null,
        x,
        y,
        size,
        size,
        key === leftKey ? 3230463 : key === rightKey ? 3265023 : 16758531
      );
      const hit = new Phaser.Geom.Rectangle(-size / 2, -size / 2, size, size);
      s.setInteractive({
        hitArea: hit,
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true
      });
      s.on("pointerdown", () => {
        s.setScale(0.94);
        s.setAlpha(0.85);
        if (key === leftKey) this._pressLeft();
        if (key === rightKey) this._pressRight();
        if (key === actionKey) this._pressAction();
      });
      s.on("pointerup", () => {
        s.setScale(1);
        s.setAlpha(1);
      });
      s.on("pointerout", () => {
        s.setScale(1);
        s.setAlpha(1);
      });
      s.setDepth(20);
      return s;
    };
    const leftX = 160, leftY = this.H - 100;
    const rightX = 490, rightY = this.H - 100;
    const actionX = this.W - 160, actionY = this.H - 100;
    this.controls.left = makeBtn(leftKey, leftX, leftY);
    this.controls.right = makeBtn(rightKey, rightX, rightY);
    this.controls.action = makeBtn(actionKey, actionX, actionY);
  }
  _pressLeft() {
    if (this.busy) return;
    if (this.turn === "PLAYER_AIM") {
      this.aimIndex = Math.max(-1, this.aimIndex - 1);
      this._setStatus(`Your Shot: Aim ${this._laneName(this.aimIndex)} (Space to Kick)`);
    } else if (this.turn === "CPU_AIM") {
      this.diveIndex = Math.max(-1, this.diveIndex - 1);
      this._setStatus(`Defend: Dive ${this._laneName(this.diveIndex)} (Space to Dive)`);
    }
    this._updateUI();
  }
  _pressRight() {
    if (this.busy) return;
    if (this.turn === "PLAYER_AIM") {
      this.aimIndex = Math.min(1, this.aimIndex + 1);
      this._setStatus(`Your Shot: Aim ${this._laneName(this.aimIndex)} (Space to Kick)`);
    } else if (this.turn === "CPU_AIM") {
      this.diveIndex = Math.min(1, this.diveIndex + 1);
      this._setStatus(`Defend: Dive ${this._laneName(this.diveIndex)} (Space to Dive)`);
    }
    this._updateUI();
  }
  _pressAction() {
    if (this.busy) return;
    if (this.turn === "PLAYER_AIM") {
      this._setTurn("PLAYER_SHOT");
    } else if (this.turn === "CPU_AIM") {
      this._setTurn("CPU_SHOT");
    }
  }
  _laneName(idx) {
    return idx === -1 ? "Left" : idx === 0 ? "Center" : "Right";
  }
  _autoCommit() {
    if (this.busy) return;
    if (this.turn === "PLAYER_AIM") {
      this._setStatus("Auto: Center Kick");
      this.aimIndex = 0;
      this._setTurn("PLAYER_SHOT");
    } else if (this.turn === "CPU_AIM") {
      this._setStatus("Auto: Center Dive");
      this.diveIndex = 0;
      this._setTurn("CPU_SHOT");
    }
  }
  // ---------------------------
  // Audio
  // ---------------------------
  _initAudio() {
    const aud = this.cfg.audio || {};
    this.sfx.bgm = aud.bgm ? this.sound.add("bgm") : null;
    this.sfx.kick = aud.kick ? this.sound.add("kick") : aud.attack ? this.sound.add("attack") : null;
    this.sfx.save = aud.save ? this.sound.add("save") : aud.hit ? this.sound.add("hit") : aud.collision ? this.sound.add("collision") : null;
    this.sfx.goal = aud.goal ? this.sound.add("goal") : aud.level_complete ? this.sound.add("level_complete") : aud.collect ? this.sound.add("collect") : null;
    this.sfx.miss = aud.miss ? this.sound.add("miss") : aud.destroy ? this.sound.add("destroy") : null;
  }
  // ---------------------------
  // Asset Helpers (Fallbacks)
  // ---------------------------
  _spriteOrRect(keyOrNull, x, y, w, h, color = 8947848) {
    if (keyOrNull && this.textures.exists(keyOrNull)) {
      const s = this.add.sprite(x, y, keyOrNull);
      s.setDisplaySize(w, h);
      return s;
    }
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillRoundedRect(x - w * 0.5, y - h * 0.5, w, h, Math.min(12, w * 0.1));
    g.x = x;
    g.y = y;
    g.displayWidth = w;
    g.displayHeight = h;
    return g;
  }
};
var gamescene_default = GameScene;

// ../../../../../../home/user/browser-games-3/s7-penalty/_inline0.js
var WinScene = class extends Phaser.Scene {
  constructor() {
    super("WinScene");
  }
  create() {
    const { width: w, height: h } = this.sys.game.config;
    this.add.rectangle(w / 2, h / 2, w, h, 1064223).setAlpha(0.9);
    this.add.text(w / 2, h * 0.45, "YOU WIN! \u{1F3C6}", { fontFamily: "system-ui", fontSize: "64px", color: "#b6ffb6" }).setOrigin(0.5);
    this.add.text(w / 2, h * 0.58, "Tap / Click / Space to Restart", { fontFamily: "system-ui", fontSize: "28px", color: "#ffffff" }).setOrigin(0.5);
    this.input.keyboard.once("keydown-SPACE", () => this.scene.start("GameScene"));
    this.input.once("pointerdown", () => this.scene.start("GameScene"));
  }
};
var GameOverScene = class extends Phaser.Scene {
  constructor() {
    super("GameOverScene");
  }
  create() {
    const { width: w, height: h } = this.sys.game.config;
    this.add.rectangle(w / 2, h / 2, w, h, 4001808).setAlpha(0.9);
    this.add.text(w / 2, h * 0.45, "YOU LOSE! \u{1F61E}", { fontFamily: "system-ui", fontSize: "64px", color: "#ffb6b6" }).setOrigin(0.5);
    this.add.text(w / 2, h * 0.58, "Tap / Click / Space to Retry", { fontFamily: "system-ui", fontSize: "28px", color: "#ffffff" }).setOrigin(0.5);
    this.input.keyboard.once("keydown-SPACE", () => this.scene.start("GameScene"));
    this.input.once("pointerdown", () => this.scene.start("GameScene"));
  }
};
(async function boot() {
  let cfg = {};
  try {
    const res = await fetch("./config.json", { cache: "no-store" });
    cfg = await res.json();
  } catch (e) {
    console.warn("Failed to load config.json, using defaults.", e);
  }
  const phaserConfig = {
    type: Phaser.AUTO,
    parent: "game",
    backgroundColor: "#0b0f1a",
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 1080,
      height: 1920
    },
    render: { pixelArt: false, roundPixels: true },
    physics: { default: "arcade", arcade: { debug: false } },
    scene: [gamescene_default, WinScene, GameOverScene]
  };
  const game = new Phaser.Game(phaserConfig);
  game.events.on("ready", () => {
    game.scene.keys["GameScene"]?.registry?.set("cfg", cfg);
  });
  game.scene.getScene("GameScene").events.once("create", function() {
    this.registry.set("cfg", cfg);
  });
})();
