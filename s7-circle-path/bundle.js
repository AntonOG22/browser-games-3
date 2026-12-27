var __modurl=new URL("bundle.js",document.baseURI).href;

// ../../../../../../home/user/browser-games-3/s7-circle-path/mechanics.js
var bgColors = [6470936, 16759552, 16732928, 13766708, 16729948, 9377458];
var angleRange = [25, 155];
var BALL_SCALE = 1.9;
var TARGET_SCALE = 1.7;
var ARM_SCALE = 1.5;
var GamePlayScene = class extends Phaser.Scene {
  constructor() {
    super("GamePlayScene");
    this.configData = null;
    this.mechanics = null;
    this.texts = null;
    this.tintColor = 16777215;
    this.tintColor2 = 16777215;
    this.targetArray = [];
    this.steps = 0;
    this.rotatingDirection = 0;
    this.rotationAngle = 0;
    this.rotatingBall = 1;
    this.destroyFlag = false;
    this.saveRotationSpeed = 0;
    this.gameGroup = null;
    this.ballContainer = null;
    this.targetContainer = null;
    this.arm = null;
    this.balls = [];
    this.bgImage = null;
    this.scoreback = null;
    this.scoreback1 = null;
    this.targetGoal = 0;
    this.currentScore = 0;
    this.scoreText = null;
    this.targetText = null;
    this.startOverlay = null;
    this.winOverlay = null;
    this.gameOverOverlay = null;
    this.bgm = null;
    this.collectSfx = null;
    this.isGameOver = false;
    this.gameStarted = false;
  }
  preload() {
    this.load.json("levelConfig", "config.json");
    this.load.once("filecomplete-json-levelConfig", () => {
      const cfg = this.cache.json.get("levelConfig");
      if (!cfg) {
        console.error("config.json missing or invalid");
        return;
      }
      this.configData = cfg;
      const { images1, images2, ui, audio, mechanics, texts } = cfg;
      this.mechanics = mechanics || {};
      this.texts = texts || {};
      if (images1) {
        Object.keys(images1).forEach((key) => {
          this.load.image(key, images1[key]);
        });
      }
      if (images2) {
        Object.keys(images2).forEach((key) => {
          this.load.image(key, images2[key]);
        });
      }
      if (ui) {
        Object.keys(ui).forEach((key) => {
          this.load.image(key, ui[key]);
        });
      }
      if (audio) {
        Object.keys(audio).forEach((key) => {
          this.load.audio(key, audio[key]);
        });
      }
    });
  }
  create() {
    const width = this.scale.width;
    const height = this.scale.height;
    if (!this.configData) {
      console.error("Config data not loaded. Check config.json and paths.");
      this.mechanics = this.mechanics || {
        ballDistance: 180,
        rotationSpeed: 4,
        visibleTargets: 7,
        targetGoal: 5
      };
      this.texts = this.texts || {
        scoreLabel: "Score",
        targetLabel: "Target",
        howToPlayTitle: "How to Play",
        howToPlayBody: "Tap when the moving ball\nis over the next target.\n\nMiss a tap and you lose!",
        winTitle: "Level Completed",
        gameOverTitle: "Game Over"
      };
    }
    this.saveRotationSpeed = this.mechanics.rotationSpeed || 4;
    this.targetGoal = this.mechanics.targetGoal || 5;
    this.visibleTargets = this.mechanics.visibleTargets || 7;
    this.ballDistance = this.mechanics.ballDistance || 180;
    this.isGameOver = false;
    this.gameStarted = false;
    this.targetArray = [];
    this.balls = [];
    this.currentScore = 0;
    this.bgImage = this.add.image(width / 2, height / 2, "bg");
    this.bgImage.setDisplaySize(width, height);
    this.bgImage.setDepth(-10);
    this.tintColor = Phaser.Math.RND.pick(bgColors);
    do {
      this.tintColor2 = Phaser.Math.RND.pick(bgColors);
    } while (this.tintColor === this.tintColor2);
    this.cameras.main.setBackgroundColor(0);
    if (this.sound && this.cache.audio.has("bgm")) {
      this.bgm = this.sound.add("bgm", {
        loop: true,
        volume: 0.6
      });
    }
    if (this.sound && this.cache.audio.has("collect")) {
      this.collectSfx = this.sound.add("collect", {
        volume: 1
      });
    }
    if (this.bgm) {
      this.bgm.play();
    }
    const hudStyle = {
      fontFamily: "outfit",
      fontSize: "48px",
      fontStyle: "bold",
      color: "#000000ff"
    };
    this.scoreback = this.add.image(190, 90, "scoreback");
    this.scoreText = this.add.text(80, 60, `${this.texts.scoreLabel || "Score"}: 0`, hudStyle).setDepth(1);
    this.scoreText.setOrigin(0, 0);
    this.scoreback1 = this.add.image(890, 90, "scoreback");
    this.targetText = this.add.text(
      width - 80,
      60,
      `${this.texts.targetLabel || "Target"}: ${this.targetGoal}`,
      hudStyle
    ).setDepth(1);
    this.targetText.setOrigin(1, 0);
    this.gameGroup = this.add.container(0, 0);
    this.ballContainer = this.add.container(0, 0);
    this.targetContainer = this.add.container(0, 0);
    this.gameGroup.add([this.targetContainer, this.ballContainer]);
    const baseY = height / 4 * 2.7;
    this.arm = this.add.sprite(width / 2, baseY, "arm");
    this.arm.setOrigin(0, 0.5);
    this.arm.setTint(this.tintColor2);
    this.arm.setScale(ARM_SCALE);
    this.ballContainer.add(this.arm);
    const ball1 = this.add.sprite(width / 2, baseY, "ball");
    ball1.setOrigin(0.5);
    ball1.setTint(this.tintColor2);
    ball1.setScale(BALL_SCALE);
    const ball2 = this.add.sprite(width / 2, height / 2, "ball");
    ball2.setOrigin(0.5);
    ball2.setTint(this.tintColor2);
    ball2.setScale(BALL_SCALE);
    this.balls = [ball1, ball2];
    this.ballContainer.add([ball1, ball2]);
    this.rotationAngle = 0;
    this.rotatingBall = 1;
    this.rotatingDirection = Phaser.Math.Between(0, 1);
    this.destroyFlag = false;
    this.steps = 0;
    const firstTarget = this.createTargetContainer(ball1.x, ball1.y, 0);
    this.targetContainer.add(firstTarget);
    this.targetArray.push(firstTarget);
    this.input.on("pointerdown", this.changeBall, this);
    for (let i = 0; i < this.visibleTargets; i++) {
      this.addTarget();
    }
    this.showStartOverlay();
  }
  update() {
    if (this.isGameOver || !this.balls || this.balls.length < 2 || !this.balls[0] || !this.balls[1]) {
      return;
    }
    this.rotationAngle = (this.rotationAngle + this.saveRotationSpeed * (this.rotatingDirection * 2 - 1)) % 360;
    const rad = Phaser.Math.DegToRad(this.rotationAngle);
    const centerBall = this.balls[1 - this.rotatingBall];
    const orbitBall = this.balls[this.rotatingBall];
    if (!centerBall || !orbitBall || !this.arm) {
      return;
    }
    orbitBall.x = centerBall.x - this.ballDistance * Math.sin(rad);
    orbitBall.y = centerBall.y + this.ballDistance * Math.cos(rad);
    this.arm.x = centerBall.x;
    this.arm.y = centerBall.y;
    this.arm.angle = this.rotationAngle + 90;
    const width = this.scale.width;
    const height = this.scale.height;
    const baseY = height / 4 * 2.7;
    const ballWorldX = centerBall.x + this.gameGroup.x;
    const ballWorldY = centerBall.y + this.gameGroup.y;
    const distanceX = ballWorldX - width / 2;
    const distanceY = ballWorldY - baseY;
    this.gameGroup.x = Phaser.Math.Linear(
      this.gameGroup.x,
      this.gameGroup.x - distanceX,
      0.05
    );
    this.gameGroup.y = Phaser.Math.Linear(
      this.gameGroup.y,
      this.gameGroup.y - distanceY,
      0.05
    );
  }
  changeBall() {
    if (!this.gameStarted || this.isGameOver || this.targetArray.length <= 1) {
      return;
    }
    this.destroyFlag = false;
    const currentBall = this.balls[this.rotatingBall];
    const nextTarget = this.targetArray[1];
    if (!currentBall || !nextTarget) return;
    const distanceFromTarget = Phaser.Math.Distance.Between(
      currentBall.x,
      currentBall.y,
      nextTarget.x,
      nextTarget.y
    );
    if (distanceFromTarget < 20) {
      this.rotatingDirection = Phaser.Math.Between(0, 1);
      const firstTarget = this.targetArray[0];
      this.tweens.add({
        targets: firstTarget,
        alpha: 0,
        duration: 500,
        ease: "Cubic.easeIn",
        onComplete: () => {
          firstTarget.destroy();
        }
      });
      this.targetArray.shift();
      this.arm.x = currentBall.x;
      this.arm.y = currentBall.y;
      this.rotatingBall = 1 - this.rotatingBall;
      const otherBall = this.balls[1 - this.rotatingBall];
      if (otherBall) {
        this.rotationAngle = Phaser.Math.RadToDeg(
          Phaser.Math.Angle.Between(
            otherBall.x,
            otherBall.y,
            currentBall.x,
            currentBall.y
          )
        ) - 90;
        this.arm.angle = this.rotationAngle + 90;
      }
      for (let i = 0; i < this.targetArray.length; i++) {
        this.targetArray[i].alpha = Math.min(
          1,
          this.targetArray[i].alpha + 1 / 7
        );
      }
      this.addTarget();
      this.currentScore += 1;
      if (this.scoreText) {
        this.scoreText.setText(
          `${this.texts.scoreLabel || "Score"}: ${this.currentScore}`
        );
      }
      if (this.collectSfx) {
        this.collectSfx.play();
      }
      if (this.currentScore >= this.targetGoal) {
        this.handleWin();
        return;
      }
    } else {
      this.gameOver();
      return;
    }
  }
  addTarget() {
    this.steps++;
    const lastTarget = this.targetArray[this.targetArray.length - 1];
    const startX = lastTarget.x;
    const startY = lastTarget.y;
    const randomAngle = Phaser.Math.Between(
      angleRange[0] + 90,
      angleRange[1] + 90
    );
    const targetX = startX + this.ballDistance * Math.sin(Phaser.Math.DegToRad(randomAngle));
    const targetY = startY + this.ballDistance * Math.cos(Phaser.Math.DegToRad(randomAngle));
    const target = this.createTargetContainer(targetX, targetY, this.steps);
    target.alpha = 1 - this.targetArray.length * (1 / 7);
    this.targetContainer.add(target);
    this.targetArray.push(target);
  }
  createTargetContainer(x, y, stepNumber) {
    const targetSprite = this.add.sprite(0, 0, "target");
    targetSprite.setOrigin(0.5);
    targetSprite.setScale(TARGET_SCALE);
    const colorHex = "#" + this.tintColor.toString(16).padStart(6, "0");
    const text = this.add.text(0, 0, stepNumber.toString(), {
      fontFamily: "outfit",
      fontSize: "32px",
      fontStyle: "bold",
      color: colorHex,
      align: "center"
    });
    text.setOrigin(0.5);
    const container = this.add.container(x, y, [targetSprite, text]);
    return container;
  }
  // 🔹 Start / HTP overlay
  showStartOverlay() {
    const width = this.scale.width;
    const height = this.scale.height;
    this.startOverlay = this.add.container(0, 0);
    this.startOverlay.setDepth(1e3);
    const bg = this.add.image(width / 2, height / 2, "htpbg");
    bg.setDisplaySize(width, height);
    const box = this.add.image(width / 2, height / 2, "htpbox").setScale(0.55, 0.8);
    const title = this.add.text(
      width / 2,
      height / 2 - 220,
      this.texts.howToPlayTitle || "How to Play",
      {
        fontFamily: "outfit",
        fontSize: "72px",
        fontStyle: "bold",
        color: "#ffffff",
        align: "center"
      }
    );
    title.setOrigin(0.5);
    const instructions = this.add.text(
      width / 2,
      height / 2,
      this.texts.howToPlayBody || "Tap when the moving ball\nis over the next target.\n\nMiss a tap and you lose!",
      {
        fontFamily: "outfit",
        fontSize: "50px",
        color: "#ffffff",
        align: "center",
        wordWrap: { width: box.displayWidth * 0.8 }
      }
    );
    instructions.setOrigin(0.5);
    const playBtn = this.add.image(width / 2, height / 2 + 450, "playbtn");
    playBtn.setInteractive({ useHandCursor: true });
    playBtn.on("pointerdown", () => {
      this.gameStarted = true;
      if (this.startOverlay) {
        this.startOverlay.destroy();
        this.startOverlay = null;
      }
    });
    this.startOverlay.add([bg, box, title, instructions, playBtn]);
  }
  // 🔹 Win logic + overlay
  handleWin() {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.saveRotationSpeed = 0;
    if (this.arm) this.arm.setVisible(false);
    this.input.off("pointerdown", this.changeBall, this);
    this.showWinOverlay();
  }
  showWinOverlay() {
    const width = this.scale.width;
    const height = this.scale.height;
    this.winOverlay = this.add.container(0, 0);
    this.winOverlay.setDepth(1e3);
    const bg = this.add.image(width / 2, height / 2, "winbg");
    bg.setDisplaySize(width, height);
    const box = this.add.image(width / 2, height / 2, "lvlbox").setScale(0.55);
    const title = this.add.text(
      width / 2,
      height / 2,
      this.texts.winTitle || "Level Completed",
      {
        fontFamily: "outfit",
        fontSize: "72px",
        fontStyle: "bold",
        color: "#ffffff",
        align: "center"
      }
    );
    title.setOrigin(0.5);
    const replayBtn = this.add.image(
      width / 2 - 230,
      height / 2 + 320,
      "lvl_replay"
    );
    replayBtn.setInteractive({ useHandCursor: true });
    replayBtn.on("pointerdown", () => {
      if (this.bgm) this.bgm.stop();
      this.scene.restart();
    });
    const nextBtn = this.add.image(
      width / 2 + 230,
      height / 2 + 320,
      "nextbtn"
    );
    nextBtn.setInteractive({ useHandCursor: true });
    nextBtn.on("pointerdown", () => {
      if (this.bgm) this.bgm.stop();
      this.notifyParent("sceneComplete", { result: "win" });
    });
    this.winOverlay.add([bg, box, title, replayBtn, nextBtn]);
  }
  // 🔹 Game over logic + overlay
  gameOver() {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.input.off("pointerdown", this.changeBall, this);
    this.saveRotationSpeed = 0;
    if (this.arm) {
      this.arm.setVisible(false);
    }
    this.showGameOverOverlay();
  }
  showGameOverOverlay() {
    const width = this.scale.width;
    const height = this.scale.height;
    this.gameOverOverlay = this.add.container(0, 0);
    this.gameOverOverlay.setDepth(1e3);
    const bg = this.add.image(width / 2, height / 2, "ovrbg");
    bg.setDisplaySize(width, height);
    const box = this.add.image(width / 2, height / 2, "ovrbox").setScale(0.55);
    const title = this.add.text(
      width / 2,
      height / 2 - 150,
      this.texts.gameOverTitle || "Game Over",
      {
        fontFamily: "outfit",
        fontSize: "72px",
        fontStyle: "bold",
        color: "#ffffff",
        align: "center"
      }
    );
    title.setOrigin(0.5);
    const info = this.add.text(
      width / 2,
      height / 2,
      `${this.texts.scoreLabel || "Score"}: ${this.currentScore}
${this.texts.targetLabel || "Target"}: ${this.targetGoal}`,
      {
        fontFamily: "outfit",
        fontSize: "48px",
        color: "#ffffff",
        align: "center"
      }
    );
    info.setOrigin(0.5);
    const replayBtn = this.add.image(
      width / 2,
      height / 2 + 360,
      "replaybtn"
    );
    replayBtn.setInteractive({ useHandCursor: true });
    replayBtn.on("pointerdown", () => {
      if (this.bgm) this.bgm.stop();
      this.scene.restart();
    });
    this.gameOverOverlay.add([bg, box, title, info, replayBtn]);
  }
  // 🔹 PostMessage helper for parent
  notifyParent(type, data) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type, ...data }, "*");
    }
  }
};

// ../../../../../../home/user/browser-games-3/s7-circle-path/_inline0.js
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
