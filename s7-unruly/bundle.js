var __modurl=new URL("bundle.js",document.baseURI).href;

// ../../../../../../home/user/browser-games-3/s7-unruly/mechanics.js
var UnrulyScene = class extends Phaser.Scene {
  constructor() {
    super("UnrulyScene");
    Object.getOwnPropertyNames(Object.getPrototypeOf(this)).forEach((fn) => {
      if (typeof this[fn] === "function") this[fn] = this[fn].bind(this);
    });
  }
  preload() {
    const basePath = __modurl.substring(0, __modurl.lastIndexOf("/"));
    this.load.json("levelConfig", `${basePath}/config.json`);
    this.load.once("filecomplete-json-levelConfig", () => {
      const cfg = this.cache.json.get("levelConfig") || {};
      const spritesheets = cfg.spritesheets || {};
      const eveData = spritesheets.player || {};
      const rawMain = new URLSearchParams(window.location.search).get("main") || "";
      const cleanMain = rawMain.replace(/^"|"$/g, "");
      const sheetUrl = cleanMain ? cleanMain : eveData.path ? `${basePath}/${eveData.path}` : `${basePath}/assets/eve_spritesheet.png`;
      const frameW = eveData.frameWidth || 102;
      const frameH = eveData.frameHeight || 158;
      this.load.spritesheet("player", sheetUrl, {
        frameWidth: frameW,
        frameHeight: frameH
      });
      if (cfg.images2) {
        Object.entries(cfg.images2).forEach(([key, url]) => {
          this.load.image(key, `${basePath}/${url}`);
        });
      }
      if (cfg.ui) {
        Object.entries(cfg.ui).forEach(([key, url]) => {
          this.load.image(key, `${basePath}/${url}`);
        });
      }
      if (cfg.audio) {
        Object.entries(cfg.audio).forEach(([key, url]) => {
          this.load.audio(key, `${basePath}/${url}`);
        });
      }
    });
  }
  create() {
    const cfg = this.cache.json.get("levelConfig") || {};
    const images = cfg.images || {};
    const sheets = cfg.spritesheets || {};
    const mechanics = cfg.mechanics || {};
    const events = cfg.events || [];
    const GAME_WIDTH = cfg.orientation?.width || 1080;
    const GAME_HEIGHT = cfg.orientation?.height || 1920;
    this.bgm = this.sound.add("bgm", { loop: true, volume: 0.3 });
    this.bgm.play();
    const STATS = [
      { key: "gold", color: 16769126, label: "Gold" },
      { key: "popularity", color: 5884671, label: "Popularity" },
      { key: "ego", color: 16607655, label: "Royal Ego" },
      { key: "chaos", color: 11568887, label: "Chaos" }
    ];
    this.GAME_WIDTH = GAME_WIDTH;
    this.GAME_HEIGHT = GAME_HEIGHT;
    this.STATS = STATS;
    this.STAT_MIN = mechanics.statMin ?? 0;
    this.STAT_MAX = mechanics.statMax ?? 10;
    this.CHOICES_TO_WIN = mechanics.choicesToWin ?? 20;
    this.EVENTS = events;
    this.sys.cameras.main.setBackgroundColor(16118760);
    if (images.bg) {
      this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, "background").setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(-1);
    }
    this.stats = { gold: 5, popularity: 5, ego: 5, chaos: 5 };
    this.dilemmasSolved = 0;
    this.isGameOver = false;
    this.eventDeck = Phaser.Utils.Array.Shuffle([...this.EVENTS]);
    this.statBars = [];
    this.statTexts = [];
    let barWidth = 200, barHeight = 32, spacing = 40;
    let totalWidth = STATS.length * barWidth + (STATS.length - 1) * spacing;
    let startX = GAME_WIDTH / 2 - totalWidth / 2 + barWidth / 2;
    for (let i = 0; i < STATS.length; i++) {
      let x = startX + i * (barWidth + spacing);
      this.add.text(x, 40, STATS[i].label, {
        fontFamily: "outfit",
        fontSize: 26,
        color: "#ffffff"
      }).setOrigin(0.5).setDepth(10);
      let t = this.add.text(x, 75, this.stats[STATS[i].key], {
        fontFamily: "outfit",
        fontSize: 28,
        color: "#ffffff"
      }).setOrigin(0.5).setDepth(10);
      this.statTexts.push(t);
    }
    if (sheets.player) {
      this.anims.create({
        key: "idle",
        frames: this.anims.generateFrameNumbers("player", { start: 18, end: 18 }),
        frameRate: 5,
        repeat: -1
      });
      this.monarch = this.add.sprite(GAME_WIDTH / 2, GAME_HEIGHT - 160, "player").setOrigin(0.5);
      this.monarch.setScale(2);
      this.monarch.play("idle");
    }
    this.createUI();
    this.showNextEvent();
    this.showInstructions();
  }
  createUI() {
    this.textBox = this.add.image(540, 60, "scorebar").setScrollFactor(0).setDepth(9).setScale(1).setOrigin(0.5);
  }
  showNextEvent() {
    if (this.eventCard) this.eventCard.destroy();
    if (this.dilemmasSolved >= this.CHOICES_TO_WIN) return this.showEndScreen(true);
    if (this.eventDeck.length === 0) this.eventDeck = Phaser.Utils.Array.Shuffle([...this.EVENTS]);
    this.currentEvent = this.eventDeck.pop();
    this.dilemmasSolved++;
    let cardW = 800, cardH = 600;
    this.eventCard = this.add.container(this.GAME_WIDTH / 2, 520 + cardH / 2);
    let bg = this.add.rectangle(0, 0, cardW, cardH, 16777215).setStrokeStyle(7, 14338184).setOrigin(0.5);
    let advCirc = this.add.circle(0, -cardH / 2 + 100, 80, 15718792).setStrokeStyle(4, 1638);
    let advInitials = this.add.text(0, -cardH / 2 + 100, this.currentEvent.advisor.split(" ").map((w) => w[0]).join(""), {
      fontSize: 60,
      color: "#222",
      fontFamily: "outfit"
    }).setOrigin(0.5);
    let dilemmaText = this.add.text(0, -cardH / 2 + 200, this.currentEvent.text, {
      fontFamily: "outfit",
      fontSize: 34,
      color: "#222",
      align: "center",
      wordWrap: { width: cardW - 60 }
    }).setOrigin(0.5, 0);
    let btns = [], btnY = 100, btnH = 100, btnGap = 32;
    this.currentEvent.choices.forEach((choice, i) => {
      let btn = this.createChoiceButton(0, btnY + i * (btnH + btnGap), cardW - 120, btnH, choice.text, () => {
        if (this.isGameOver) return;
        this.handleChoice(choice.effects);
      });
      btns.push(btn);
    });
    this.eventCard.add([bg, advCirc, advInitials, dilemmaText, ...btns]);
  }
  createChoiceButton(x, y, w, h, label, cb) {
    let grp = this.add.container(x, y);
    let btnBg = this.add.rectangle(0, 0, w, h, 16312275).setStrokeStyle(5, 11110228).setOrigin(0.5);
    btnBg.setInteractive({ useHandCursor: true });
    btnBg.on("pointerdown", () => cb && cb());
    let btnText = this.add.text(0, 0, label, {
      fontFamily: "Comic Sans MS, Arial",
      fontSize: 32,
      color: "#79412b",
      align: "center",
      wordWrap: { width: w - 30 }
    }).setOrigin(0.5);
    grp.add([btnBg, btnText]);
    return grp;
  }
  handleChoice(effects) {
    for (let k in effects) {
      if (this.stats[k] !== void 0) {
        this.stats[k] += effects[k];
        if (this.stats[k] > this.STAT_MAX) this.stats[k] = this.STAT_MAX;
        if (this.stats[k] < this.STAT_MIN) this.stats[k] = this.STAT_MIN;
      }
    }
    this.updateStatBars();
    if (Object.values(this.stats).some((val) => val === this.STAT_MIN || val === this.STAT_MAX)) return this.showEndScreen(false);
    this.time.delayedCall(500, () => this.showNextEvent());
  }
  updateStatBars() {
    for (let i = 0; i < this.STATS.length; i++) {
      let key = this.STATS[i].key;
      this.statTexts[i].setText(this.stats[key]);
    }
  }
  showEndScreen(won) {
    this.isGameOver = true;
    if (this.eventCard) this.eventCard.destroy();
    this.winGame(won);
  }
  startGame() {
    this.instructionVisible = false;
    if (this.htpOverlay) this.htpOverlay.destroy();
  }
  showInstructions() {
    this.instructionVisible = true;
    this.htpOverlay = this.add.container(0, 0).setDepth(10);
    this.blur = this.add.rectangle(0, 0, 1080, 1920, 0, 0.5).setOrigin(0);
    this.howToPlayBox = this.add.image(540, 820, "htp");
    this.descriptionText = this.add.text(
      540,
      800,
      "Guide Ruly through tricky royal decisions! Each choice you make affects your kingdom\u2019s fate. Read the event, pick wisely, and balance the stats to survive. Make the wrong move... and chaos awaits!",
      {
        font: "60px Outfit",
        color: "#ffffff",
        wordWrap: { width: 800, useAdvancedWrap: true }
      }
    ).setOrigin(0.5);
    this.targetLabel = this.add.text(240, 1200, "", {
      font: "60px Outfit",
      color: "#ffffff"
    }).setOrigin(0.5);
    this.targetScoreText = this.add.text(850, 1200, ``, {
      font: "60px Outfit",
      color: "#ffffff"
    }).setOrigin(0.5);
    this.playButton = this.add.image(540, 1450, "play_game").setInteractive();
    this.playButton.on("pointerdown", () => {
      this.startGame();
    });
    this.htpOverlay.add([
      this.blur,
      this.howToPlayBox,
      this.descriptionText,
      this.targetLabel,
      this.targetScoreText,
      this.playButton
    ]);
  }
  gameOver() {
    this.gameOver = true;
    this.bgm?.stop();
    const blur = this.add.rectangle(0, 0, 1080, 1920, 0, 0.5).setOrigin(0).setDepth(9);
    console.log("Blur created:", blur);
    const gameOverBox = this.add.image(540, 820, "game_over").setDepth(10);
    const yourScore = this.add.text(250, 880, "Time Left", {
      font: "60px Outfit",
      color: "#FFFFFF"
    }).setOrigin(0.5).setDepth(11);
    const yourUserScore = this.add.text(870, 880, `${this.timeLeft}`, {
      font: "60px Outfit",
      color: "#FFFFFF"
    }).setOrigin(0.5).setDepth(11);
    const restartButton = this.add.image(540, 1170, "replay_level").setInteractive().setDepth(10);
    restartButton.on("pointerdown", () => {
      if (this.gameover && this.gameover) this.gameover.stop();
      blur.destroy();
      gameOverBox.destroy();
      yourScore.destroy();
      yourUserScore.destroy();
      restartButton.destroy();
      this.scene.restart();
    });
  }
  winGame(won) {
    this.gameOver = true;
    this.bgm.stop();
    const gameOverBox = this.add.image(540, 820, "level_complete").setDepth(10);
    const buttonY = 1170;
    const buttonSpacing = 240;
    const blur = this.add.rectangle(0, 0, 1080, 1920, 0, 0.5).setOrigin(0).setDepth(9);
    console.log("Blur created:", blur);
    const msg = won ? "\u{1F389} You Rule!.Bards will sing your questionable wisdom." : "\u{1F451} Your reign is over!.Nobody said ruling was easy!";
    const txt = this.add.text(540, 770, msg, {
      fontFamily: "outfit",
      fontSize: 40,
      color: "#ffffff",
      align: "center",
      wordWrap: { width: 760 }
    }).setOrigin(0.5).setDepth(15);
    const stats = this.add.text(
      540,
      930,
      `Gold: ${this.stats.gold}
Popularity: ${this.stats.popularity}
Royal Ego: ${this.stats.ego}
Chaos: ${this.stats.chaos}
Problems Solved: ${this.dilemmasSolved}`,
      { fontFamily: "outfit", fontSize: 34, color: "#ffffff", align: "center" }
    ).setOrigin(0.5).setDepth(15);
    const replayButton = this.add.image(540 - buttonSpacing, buttonY, "replay").setInteractive().setDepth(10);
    const nextButton = this.add.image(540 + buttonSpacing, buttonY, "next").setInteractive().setDepth(10);
    replayButton.on("pointerdown", () => {
      blur.destroy();
      gameOverBox.destroy();
      txt.destroy();
      stats.destroy();
      nextButton.destroy();
      replayButton.destroy();
      this.scene.restart();
    });
    nextButton.on("pointerdown", () => {
      blur.destroy();
      gameOverBox.destroy();
      txt.destroy();
      stats.destroy();
      nextButton.destroy();
      replayButton.destroy();
      this.notifyParent("sceneComplete", { result: "win" });
    });
  }
  notifyParent(type, data) {
    if (window.parent !== window) {
      window.parent.postMessage({ type, ...data }, "*");
    }
  }
};

// ../../../../../../home/user/browser-games-3/s7-unruly/_inline0.js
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
  scene: UnrulyScene
});
