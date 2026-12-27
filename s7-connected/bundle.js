var __modurl=new URL("bundle.js",document.baseURI).href;

// ../../../../../../home/user/browser-games-3/s7-connected/mechanics.js
var DEFAULT_ROWS = 6;
var DEFAULT_COLS = 6;
var DEFAULT_TARGET_SCORE = 20;
var DEFAULT_TIME_LIMIT = 30;
var DEFAULT_DOT_SCALE_RATIO = 0.6;
var DEFAULT_PROGRESS_SEGMENTS = 12;
var GamePlayScene = class extends Phaser.Scene {
  constructor() {
    super("GamePlayScene");
    this.mode = "start";
    this.w = 400;
    this.h = 500;
    this.rows = DEFAULT_ROWS;
    this.cols = DEFAULT_COLS;
    this.tileSize = 60;
    this.offsetX = 0;
    this.offsetY = 0;
    this.targetScore = DEFAULT_TARGET_SCORE;
    this.timeLimit = DEFAULT_TIME_LIMIT;
    this.dotScaleRatio = DEFAULT_DOT_SCALE_RATIO;
    this.progressSegments = DEFAULT_PROGRESS_SEGMENTS;
    this.isSoundOn = true;
    this.grid = [];
    this.dotsGroup = null;
    this.score = 0;
    this.bestScore = 0;
    this.moves = 0;
    this.count = 0;
    this.currentType = -1;
    this.lastRow = -1;
    this.lastCol = -1;
    this.clicked = false;
    this.labelScore = null;
    this.labelTarget = null;
    this.labelMoves = null;
    this.progressBar = null;
    this.progressBg = null;
    this.progressStep = 1;
    this.progressMaxWidth = 1;
    this.cellBackgrounds = null;
    this.scoreBg = null;
    this.targetBg = null;
    this.timeBg = null;
    this.bgImage = null;
    this.timeLeft = this.timeLimit;
    this.timerText = null;
    this.timerEvent = null;
    this.tap1_s = null;
    this.tap2_s = null;
    this.tap3_s = null;
    this.combo_s = null;
    this.bgm = null;
    this.startOverlay = null;
    this.winOverlay = null;
    this.gameOverlay = null;
    this.particles = null;
    this.configData = null;
    this.basePath = null;
  }
  // ----------------- Phaser lifecycle -----------------
  preload() {
    try {
      this.basePath = __modurl.substring(
        0,
        __modurl.lastIndexOf("/")
      );
    } catch (e) {
      this.basePath = ".";
    }
    const resolvePath = (relPath) => {
      if (!relPath) return relPath;
      if (/^https?:\/\//i.test(relPath)) return relPath;
      if (relPath.startsWith("/")) return relPath;
      return `${this.basePath}/${relPath}`;
    };
    this.load.json("levelConfig", `${this.basePath}/config.json`);
    this.load.once("filecomplete-json-levelConfig", () => {
      this.configData = this.cache.json.get("levelConfig") || {};
      const images1 = this.configData.images1 || {};
      Object.entries(images1).forEach(([key, relPath]) => {
        this.load.image(key, resolvePath(relPath));
      });
      const images2 = this.configData.images2 || {};
      Object.entries(images2).forEach(([key, relPath]) => {
        this.load.image(key, resolvePath(relPath));
      });
      const ui = this.configData.ui || {};
      Object.entries(ui).forEach(([key, relPath]) => {
        this.load.image(key, resolvePath(relPath));
      });
      const audio = this.configData.audio || {};
      Object.entries(audio).forEach(([key, relPath]) => {
        this.load.audio(key, resolvePath(relPath));
      });
      this.load.start();
    });
  }
  create() {
    const { width, height } = this.scale;
    this.w = width;
    this.h = height;
    if (!this.configData) {
      this.configData = {};
    }
    const mech = this.configData.mechanics || {};
    this.rows = mech.rows || DEFAULT_ROWS;
    this.cols = mech.cols || DEFAULT_COLS;
    this.targetScore = mech.targetScore || DEFAULT_TARGET_SCORE;
    this.timeLimit = mech.timeLimit || DEFAULT_TIME_LIMIT;
    this.dotScaleRatio = mech.dotScaleRatio || DEFAULT_DOT_SCALE_RATIO;
    this.progressSegments = mech.progressSegments || DEFAULT_PROGRESS_SEGMENTS;
    this.timeLeft = this.timeLimit;
    this.bestScore = 0;
    try {
      const tmp = parseInt(
        window.localStorage.getItem("7_best_score") || "0",
        10
      );
      if (!isNaN(tmp) && tmp > 0) this.bestScore = tmp;
    } catch (e) {
    }
    this.tap1_s = this.sound.add("tap1");
    this.tap2_s = this.sound.add("tap2");
    this.tap3_s = this.sound.add("tap3");
    this.combo_s = this.sound.add("combo");
    if (this.sound.get("bgm")) {
      this.sound.get("bgm").stop();
    }
    this.bgm = this.sound.add("bgm", { loop: true, volume: 0.6 });
    this.showStartOverlay();
  }
  update() {
    if (this.mode === "play") {
      this.updatePlay();
    }
  }
  // ----------------- Messaging to parent -----------------
  notifyParent(type, data) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type, ...data }, "*");
    }
  }
  // ----------------- START OVERLAY -----------------
  showStartOverlay() {
    this.mode = "start";
    if (this.bgm && !this.bgm.isPlaying) {
      this.bgm.play();
    }
    if (this.startOverlay) {
      this.startOverlay.destroy(true);
      this.startOverlay = null;
    }
    const texts = this.configData.texts || {};
    const htpTitle = texts.htpTitle || "HOW TO PLAY";
    const htpBody = texts.htpBody || `Connect same-colored dots
by dragging to make chains.

Reach ${this.targetScore} points
within ${this.timeLimit} seconds!`;
    const container = this.add.container(0, 0).setDepth(20);
    this.startOverlay = container;
    const bg = this.add.image(this.w / 2, this.h / 2, "htpbg");
    const bgScale = Math.max(this.w / bg.width, this.h / bg.height);
    bg.setScale(bgScale);
    const box = this.add.image(this.w / 2, this.h * 0.5, "htpbox");
    const boxScale = Math.min(
      this.w * 0.9 / box.width,
      this.h * 0.5 / box.height
    );
    box.setScale(boxScale);
    const title = this.add.text(this.w / 2, this.h * 0.32 + 200, htpTitle, {
      fontFamily: "outfit",
      fontSize: `${Math.round(this.h * 0.035)}px`,
      color: "#ffffff"
    }).setOrigin(0.5);
    const info = this.add.text(this.w / 2, this.h * 0.42 + 150, htpBody, {
      fontFamily: "outfit",
      fontSize: `${Math.round(this.h * 0.026)}px`,
      color: "#ffffff",
      align: "center"
    }).setOrigin(0.5);
    const dotKeys = ["player1", "player2", "player3", "player4"];
    const dotsY = this.h * 0.48 + 200;
    const dotTargetSize = this.h * 0.05;
    const spacing = dotTargetSize * 1.6;
    const dots = dotKeys.map((key, index) => {
      const x = this.w / 2 + (index - (dotKeys.length - 1) / 2) * spacing;
      const sprite = this.add.image(x, dotsY - 40, key);
      const scale = dotTargetSize / sprite.width;
      sprite.setScale(scale);
      return sprite;
    });
    const playBtn = this.add.image(this.w / 2, this.h * 0.78 - 200, "playbtn").setInteractive({ useHandCursor: true });
    playBtn.on("pointerdown", () => {
      if (this.tap1_s) this.tap1_s.play({ volume: 0.6 });
      container.destroy(true);
      this.startGame();
    });
    container.add([bg, box, title, info, ...dots, playBtn]);
  }
  // ----------------- GAMEPLAY SETUP -----------------
  startGame() {
    this.mode = "play";
    this.tileSize = this.w * 0.9 / this.cols;
    const gridWidth = this.cols * this.tileSize;
    this.offsetX = (this.w - gridWidth) / 2 + this.tileSize / 2;
    this.offsetY = this.h * 0.22;
    if (this.bgImage) {
      this.bgImage.destroy();
      this.bgImage = null;
    }
    this.bgImage = this.add.image(this.w / 2, this.h / 2, "bg");
    const bgScale = Math.max(this.w / this.bgImage.width, this.h / this.bgImage.height);
    this.bgImage.setScale(bgScale).setDepth(0);
    this.createGridBackground();
    this.dotsGroup = this.add.group();
    this.grid = new Array(this.rows).fill(null).map(() => new Array(this.cols).fill(null));
    this.score = 0;
    this.moves = 0;
    this.count = 0;
    this.currentType = -1;
    this.lastRow = -1;
    this.lastCol = -1;
    this.clicked = false;
    this.timeLeft = this.timeLimit;
    if (this.timerEvent) {
      this.timerEvent.remove(false);
      this.timerEvent = null;
    }
    const hudY = this.h * 0.08;
    this.scoreBg = this.add.image(this.w * 0.2, hudY, "scoreback");
    const hudScale = Math.min(
      this.w * 0.28 / this.scoreBg.width,
      this.h * 0.08 / this.scoreBg.height
    );
    this.scoreBg.setScale(hudScale);
    this.labelScore = this.add.text(
      this.scoreBg.x,
      this.scoreBg.y,
      "Score: 0",
      {
        fontFamily: "outfit",
        fontSize: `${Math.round(this.h * 0.025)}px`,
        color: "#070606ff"
      }
    ).setOrigin(0.5);
    this.targetBg = this.add.image(this.w * 0.5, hudY, "scoreback");
    this.targetBg.setScale(hudScale);
    this.labelTarget = this.add.text(
      this.targetBg.x,
      this.targetBg.y,
      `Target: ${this.targetScore}`,
      {
        fontFamily: "outfit",
        fontSize: `${Math.round(this.h * 0.025)}px`,
        color: "#000000ff"
      }
    ).setOrigin(0.5);
    this.timeBg = this.add.image(this.w * 0.8, hudY, "scoreback");
    this.timeBg.setScale(hudScale);
    this.timerText = this.add.text(
      this.timeBg.x,
      this.timeBg.y,
      `Time: ${this.timeLeft}`,
      {
        fontFamily: "outfit",
        fontSize: `${Math.round(this.h * 0.025)}px`,
        color: "#000000ff"
      }
    ).setOrigin(0.5);
    this.progressBg = this.add.sprite(this.w / 2, this.h * 0.86, "bar").setOrigin(0.5, 0.5);
    this.progressBar = this.add.sprite(this.w / 2, this.h * 0.86, "progress").setOrigin(0, 0.5);
    this.progressBar.displayWidth = 0;
    this.progressBar.x = this.w / 2 - this.progressBg.displayWidth / 2;
    this.progressMaxWidth = this.progressBg.displayWidth;
    this.progressStep = this.progressMaxWidth / this.progressSegments;
    this.buildWorld();
    this.timerEvent = this.time.addEvent({
      delay: 1e3,
      callback: this.handleTimerTick,
      callbackScope: this,
      loop: true
    });
  }
  // ----------------- GRID BACKGROUND -----------------
  createGridBackground() {
    if (this.cellBackgrounds) {
      this.cellBackgrounds.clear(true, true);
      this.cellBackgrounds = null;
    }
    this.cellBackgrounds = this.add.group();
    const cellSize = this.tileSize * 0.9;
    const radius = cellSize * 0.2;
    const textureKey = "cellbg";
    if (!this.textures.exists(textureKey)) {
      const g = this.add.graphics();
      g.fillStyle(16777215, 0.14);
      g.fillRoundedRect(0, 0, cellSize, cellSize, radius);
      g.generateTexture(textureKey, cellSize, cellSize);
      g.destroy();
    }
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const x = this.offsetX + col * this.tileSize;
        const y = this.offsetY + row * this.tileSize;
        const cell = this.add.image(x, y, textureKey).setOrigin(0.5).setDepth(1);
        this.cellBackgrounds.add(cell);
      }
    }
  }
  handleTimerTick() {
    if (this.mode !== "play") return;
    this.timeLeft--;
    if (this.timeLeft < 0) this.timeLeft = 0;
    if (this.timerText) {
      this.timerText.setText(`Time: ${this.timeLeft}`);
    }
    if (this.timeLeft <= 0) {
      if (this.timerEvent) {
        this.timerEvent.remove(false);
        this.timerEvent = null;
      }
      if (this.score >= this.targetScore) {
        this.finishGame(true);
      } else {
        this.finishGame(false);
      }
    }
  }
  buildWorld() {
    for (let i = 0; i < this.rows; i++) {
      for (let j = 0; j < this.cols; j++) {
        this.addDot(i, j, true);
      }
    }
  }
  addDot(row, col, withDelay) {
    const colorIndex = Phaser.Math.Between(1, 4);
    const textureKey = `player${colorIndex}`;
    const x = this.offsetX + col * this.tileSize;
    const y = this.offsetY + row * this.tileSize;
    const dot = this.add.sprite(x, y, textureKey).setOrigin(0.5).setDepth(2);
    dot.row = row;
    dot.col = col;
    dot.isSelected = false;
    dot.colorId = colorIndex;
    dot.clearTint();
    const ratio = this.dotScaleRatio || DEFAULT_DOT_SCALE_RATIO;
    const baseScale = this.tileSize * ratio / dot.width;
    dot.baseScale = baseScale;
    dot.setScale(0.01);
    this.dotsGroup.add(dot);
    this.grid[row][col] = dot;
    this.tweens.add({
      targets: dot,
      scaleX: baseScale,
      scaleY: baseScale,
      duration: 400,
      delay: withDelay ? col * 100 + 1 : 400
    });
  }
  // ----------------- GAMEPLAY UPDATE -----------------
  updatePlay() {
    const pointer = this.input.activePointer;
    if (pointer.isDown) {
      if (!this.clicked) {
        this.clicked = true;
        this.count = 0;
        this.currentType = -1;
        this.lastRow = -1;
        this.lastCol = -1;
        this.unselectAllDots();
      }
      this.trySelectDot(pointer);
    }
    if (!pointer.isDown && this.clicked) {
      if (this.count > 1) {
        this.removeSelectedDots();
        this.moveDotsDown();
        this.addMissingDots();
        this.updateScoreAndLabels();
      } else {
        this.unselectAllDots();
      }
      this.clicked = false;
      this.count = 0;
      this.currentType = -1;
      this.lastRow = -1;
      this.lastCol = -1;
    }
  }
  trySelectDot(pointer) {
    const dot = this.getDotAtPointer(pointer);
    if (!dot) return;
    if (dot.isSelected) return;
    if (this.count === 0 || this.currentType === -1) {
      this.currentType = dot.colorId;
      this.selectDot(dot);
      return;
    }
    if (dot.colorId === this.currentType && this.inRange(dot.row, dot.col)) {
      this.selectDot(dot);
    } else {
      this.unselectAllDots();
      this.currentType = -1;
      this.count = 0;
      this.lastRow = -1;
      this.lastCol = -1;
    }
  }
  getDotAtPointer(pointer) {
    const x = pointer.x;
    const y = pointer.y;
    for (let i = 0; i < this.rows; i++) {
      for (let j = 0; j < this.cols; j++) {
        const dot = this.grid[i][j];
        if (!dot) continue;
        const bounds = dot.getBounds();
        if (Phaser.Geom.Rectangle.Contains(bounds, x, y)) {
          return dot;
        }
      }
    }
    return null;
  }
  selectDot(dot) {
    if (this.isSoundOn) {
      const barLevel = this.progressBar.displayWidth / this.progressStep;
      if (barLevel <= 3) {
        this.tap1_s.play({ volume: 0.5 });
      } else if (barLevel <= 7) {
        this.tap2_s.play({ volume: 0.7 });
      } else {
        this.tap3_s.play({ volume: 0.9 });
      }
    }
    dot.isSelected = true;
    dot.setTint(16777062);
    dot.setScale(dot.baseScale * 1.2);
    this.count += 1;
    this.lastRow = dot.row;
    this.lastCol = dot.col;
    this.increaseBar();
  }
  inRange(row, col) {
    if (this.lastRow === -1) return true;
    return this.lastCol - 1 === col && this.lastRow === row || this.lastCol + 1 === col && this.lastRow === row || this.lastCol === col && this.lastRow - 1 === row || this.lastCol === col && this.lastRow + 1 === row;
  }
  removeSelectedDots() {
    for (let i = 0; i < this.rows; i++) {
      for (let j = 0; j < this.cols; j++) {
        const dot = this.grid[i][j];
        if (!dot || !dot.isSelected) continue;
        this.tweens.add({
          targets: dot,
          scaleX: dot.baseScale * 2,
          scaleY: dot.baseScale * 2,
          alpha: 0,
          duration: 300,
          onComplete: () => {
            dot.destroy();
          }
        });
        this.grid[i][j] = null;
      }
    }
  }
  moveDotsDown() {
    for (let col = 0; col < this.cols; col++) {
      const dotsInColumn = [];
      for (let row = this.rows - 1; row >= 0; row--) {
        const dot = this.grid[row][col];
        if (dot) {
          dotsInColumn.push(dot);
          this.grid[row][col] = null;
        }
      }
      let targetRow = this.rows - 1;
      for (let k = 0; k < dotsInColumn.length; k++) {
        const dot = dotsInColumn[k];
        dot.row = targetRow;
        this.grid[targetRow][col] = dot;
        const targetY = this.offsetY + targetRow * this.tileSize;
        this.tweens.add({
          targets: dot,
          y: targetY,
          duration: 100 * (this.rows - targetRow),
          delay: 100
        });
        targetRow--;
      }
    }
  }
  addMissingDots() {
    for (let col = 0; col < this.cols; col++) {
      for (let row = 0; row < this.rows; row++) {
        if (!this.grid[row][col]) {
          const x = this.offsetX + col * this.tileSize;
          const targetY = this.offsetY + row * this.tileSize;
          const startY = this.offsetY - this.tileSize;
          const colorIndex = Phaser.Math.Between(1, 4);
          const textureKey = `player${colorIndex}`;
          const dot = this.add.sprite(x, startY, textureKey).setOrigin(0.5);
          dot.row = row;
          dot.col = col;
          dot.isSelected = false;
          dot.colorId = colorIndex;
          dot.clearTint();
          const ratio = this.dotScaleRatio || DEFAULT_DOT_SCALE_RATIO;
          const baseScale = this.tileSize * ratio / dot.width;
          dot.baseScale = baseScale;
          dot.setScale(baseScale);
          this.dotsGroup.add(dot);
          this.grid[row][col] = dot;
          this.tweens.add({
            targets: dot,
            y: targetY,
            duration: 400,
            delay: 400
          });
        }
      }
    }
  }
  updateScoreAndLabels() {
    if (this.isSoundOn) {
      this.combo_s.play({ volume: 0.4 });
    }
    this.moves += 1;
    const multiplier = this.getMultiplierBar();
    this.score += this.count * multiplier;
    if (this.labelScore) {
      this.labelScore.setText(`Score: ${this.score}`);
    }
    this.clearBar();
    if (this.score >= this.targetScore && this.mode === "play") {
      if (this.timerEvent) {
        this.timerEvent.remove(false);
        this.timerEvent = null;
      }
      this.finishGame(true);
    }
  }
  // ----------------- BAR / MULTIPLIER -----------------
  increaseBar() {
    const level = this.progressBar.displayWidth / this.progressStep;
    if (level <= this.progressSegments - 1) {
      const newWidth = this.progressBar.displayWidth + this.progressStep;
      this.tweens.add({
        targets: this.progressBar,
        displayWidth: Math.min(newWidth, this.progressMaxWidth),
        duration: 100
      });
    }
  }
  clearBar() {
    this.tweens.add({
      targets: this.progressBar,
      displayWidth: 0,
      duration: 300
    });
  }
  getMultiplierBar() {
    const level = this.progressBar.displayWidth / this.progressStep;
    if (level <= 4) return 1;
    else if (level <= 8) return 5;
    else return 10;
  }
  unselectAllDots() {
    this.count = 0;
    for (let i = 0; i < this.rows; i++) {
      for (let j = 0; j < this.cols; j++) {
        const dot = this.grid[i][j];
        if (dot && dot.isSelected) {
          dot.isSelected = false;
          dot.clearTint();
          dot.setScale(dot.baseScale);
        }
      }
    }
    this.clearBar();
  }
  // ----------------- FINISH + OVERLAYS -----------------
  finishGame(isWin) {
    if (this.mode === "end") return;
    this.mode = "end";
    if (this.timerEvent) {
      this.timerEvent.remove(false);
      this.timerEvent = null;
    }
    if (this.dotsGroup) {
      this.dotsGroup.clear(true, true);
      this.dotsGroup = null;
    }
    this.grid = [];
    if (this.cellBackgrounds) {
      this.cellBackgrounds.clear(true, true);
      this.cellBackgrounds = null;
    }
    if (this.labelScore) this.labelScore.destroy();
    if (this.labelTarget) this.labelTarget.destroy();
    if (this.timerText) this.timerText.destroy();
    if (this.progressBar) this.progressBar.destroy();
    if (this.progressBg) this.progressBg.destroy();
    if (this.scoreBg) this.scoreBg.destroy();
    if (this.targetBg) this.targetBg.destroy();
    if (this.timeBg) this.timeBg.destroy();
    this.saveBestScore();
    if (isWin) {
      this.showWinOverlay();
    } else {
      this.showGameOverlay();
    }
  }
  saveBestScore() {
    if (this.bestScore === 0) {
      try {
        const tmp = parseInt(
          window.localStorage.getItem("7_best_score") || "0",
          10
        );
        if (!isNaN(tmp) && tmp > 0) this.bestScore = tmp;
      } catch (e) {
      }
    }
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        window.localStorage.setItem(
          "7_best_score",
          String(this.bestScore)
        );
      } catch (e) {
      }
    }
  }
  // ✅ WIN OVERLAY
  showWinOverlay() {
    if (this.winOverlay) {
      this.winOverlay.destroy(true);
      this.winOverlay = null;
    }
    const texts = this.configData.texts || {};
    const winTitle = texts.winTitle || "LEVEL COMPLETED!";
    const cont = this.add.container(0, 0).setDepth(30);
    this.winOverlay = cont;
    const bg = this.add.image(this.w / 2, this.h / 2, "winbg");
    const bgScale = Math.max(this.w / bg.width, this.h / bg.height);
    bg.setScale(bgScale);
    const box = this.add.image(this.w / 2, this.h * 0.5, "lvlbox");
    const boxScale = Math.min(
      this.w * 0.9 / box.width,
      this.h * 0.5 / box.height
    );
    box.setScale(boxScale);
    const title = this.add.text(this.w / 2, this.h * 0.35 + 200, winTitle, {
      fontFamily: "outfit",
      fontSize: `${Math.round(this.h * 0.04)}px`,
      color: "#ffffff"
    }).setOrigin(0.5);
    const info = this.add.text(this.w / 2, this.h * 0.45 + 200, `Score: ${this.score}`, {
      fontFamily: "outfit",
      fontSize: `${Math.round(this.h * 0.03)}px`,
      color: "#ffffff",
      align: "center"
    }).setOrigin(0.5);
    const replayBtn = this.add.image(this.w * 0.4 - 130, this.h * 0.78 - 200, "lvl_replay").setInteractive({ useHandCursor: true });
    replayBtn.on("pointerdown", () => {
      if (this.tap1_s) this.tap1_s.play({ volume: 0.6 });
      if (this.bgm) {
        this.bgm.stop();
      }
      this.scene.restart();
    });
    const nextBtn = this.add.image(this.w * 0.6 + 130, this.h * 0.78 - 200, "next").setInteractive({ useHandCursor: true });
    nextBtn.on("pointerdown", () => {
      if (this.tap2_s) this.tap2_s.play({ volume: 0.6 });
      this.notifyParent("sceneComplete", { result: "win" });
    });
    cont.add([bg, box, title, info, replayBtn, nextBtn]);
  }
  // ✅ GAME OVER OVERLAY
  showGameOverlay() {
    if (this.gameOverlay) {
      this.gameOverlay.destroy(true);
      this.gameOverlay = null;
    }
    const texts = this.configData.texts || {};
    const gameOverTitle = texts.gameOverTitle || "GAME OVER";
    const cont = this.add.container(0, 0).setDepth(30);
    this.gameOverlay = cont;
    const bg = this.add.image(this.w / 2, this.h / 2, "ovrbg");
    const bgScale = Math.max(this.w / bg.width, this.h / bg.height);
    bg.setScale(bgScale);
    const box = this.add.image(this.w / 2, this.h * 0.5, "ovrbox");
    const boxScale = Math.min(
      this.w * 0.9 / box.width,
      this.h * 0.5 / box.height
    );
    box.setScale(boxScale);
    const title = this.add.text(this.w / 2, this.h * 0.35 + 200, gameOverTitle, {
      fontFamily: "outfit",
      fontSize: `${Math.round(this.h * 0.04)}px`,
      color: "#ffffff"
    }).setOrigin(0.5);
    const info = this.add.text(this.w / 2, this.h * 0.45 + 200, `Score: ${this.score}`, {
      fontFamily: "outfit",
      fontSize: `${Math.round(this.h * 0.03)}px`,
      color: "#ffffff",
      align: "center"
    }).setOrigin(0.5);
    const replayBtn = this.add.image(this.w / 2, this.h * 0.78 - 200, "replay").setInteractive({ useHandCursor: true });
    replayBtn.on("pointerdown", () => {
      if (this.tap1_s) this.tap1_s.play({ volume: 0.6 });
      if (this.bgm) {
        this.bgm.stop();
      }
      this.scene.restart();
    });
    cont.add([bg, box, title, info, replayBtn]);
  }
};

// ../../../../../../home/user/browser-games-3/s7-connected/_inline0.js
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
  scene: GamePlayScene
});
