// --- 核心邏輯修改：讓噴射球能吃敵人與道具 ---
function handlePieces() {
  for (let i = pieces.length - 1; i >= 0; i--) {
    let p = pieces[i];
    p.x += p.vx; p.y += p.vy; 
    p.vx *= 0.96; p.vy *= 0.96; // 摩擦力

    // 1. 噴射球吃道具 (遠程採集)
    for (let j = items.length - 1; j >= 0; j--) {
      let it = items[j];
      if (dist(p.x, p.y, it.x, it.y) < p.r + it.r) {
        applyItemEffect(it.type);
        items.splice(j, 1);
        setTimeout(spawnItem, 8000);
      }
    }

    // 2. 噴射球吃敵人 (攻擊邏輯)
    for (let j = enemies.length - 1; j >= 0; j--) {
      let e = enemies[j];
      let d = dist(p.x, p.y, e.x, e.y);
      if (d < p.r + e.r) {
        if (p.r > e.r * 1.1) {
          // 噴射球吃掉敵人
          p.r = sqrt(p.r * p.r + e.r * e.r);
          currentScore += 200;
          enemies[j] = { x: randomPos(), y: randomPos(), r: random(30, 60) };
        } else if (e.r > p.r * 1.1) {
          // 噴射球被敵人吃掉
          e.r = sqrt(e.r * e.r + p.r * p.r);
          pieces.splice(i, 1);
          return; // 此球已消失，跳出當前迴圈
        }
      }
    }

    // 3. 回收邏輯 (原本的機制)
    if (!p.canCollect && millis() > p.spawnTime + 800) p.canCollect = true;
    if (p.canCollect && dist(pX, pY, p.x, p.y) < pR + p.r) { 
      pR = sqrt(pR * pR + p.r * p.r); 
      pieces.splice(i, 1); 
    }
  }
}

// --- 以下為完整整合後的程式碼 ---

let pX, pY, pR = 40; 
let pName = "Player", pColor;
let currentScore = 0, highScore = 0, maxLevel = 1; 
let foods = [], enemies = [], pieces = [], obstacles = [], items = [], holes = []; 
let gameState = "START", tutorialStep = 1, level = 1; 
let gameTimer = 3600, maxTime = 3600, countdown = 3, worldSize = 2000, baseWorldSize = 2000;

let activeEffects = {
  "Speed": { timer: 0, mult: 1 },
  "Shield": { timer: 0 },
  "Magnet": { timer: 0 }
};

let nameInput, colorPicker, startBtn;
let tutorialLock = 0; 

const ITEM_DATA = {
  "Speed": { name: "超級加速", col: [255, 255, 0], icon: "⚡", desc: "移動速度倍率可多重疊加" },
  "Shield": { name: "無敵護盾", col: [0, 200, 255], icon: "🛡️", desc: "免疫傷害與吞噬" },
  "Magnet": { name: "強力磁鐵", col: [255, 0, 255], icon: "🧲", desc: "大範圍自動吸取食物" },
  "Time": { name: "時光補給", col: [0, 255, 100], icon: "⌛", desc: "恢復 15 秒存活時間" }
};

function setup() {
  createCanvas(windowWidth, windowHeight);
  let savedHS = localStorage.getItem("ballGame_highScorePoints");
  if (savedHS) highScore = int(savedHS);
  let savedML = localStorage.getItem("ballGame_maxLevel");
  if (savedML) maxLevel = int(savedML);
  pName = localStorage.getItem("ballGame_pName") || "Player";
  pColor = localStorage.getItem("ballGame_pColor") || "#00F0FF";
  showStartUI();
}

function draw() {
  background(15, 15, 25); 
  if (gameState === "START") drawStartScreen();
  else if (gameState === "TUTORIAL") drawTutorialFlow(); 
  else if (gameState === "COUNTDOWN") { renderGameWorld(); drawCountdownOverlay(); }
  else if (gameState === "PLAYING") runGame();
  else if (gameState === "DEAD") drawDeadScreen();
  else if (gameState === "WIN") drawWinScreen();
}

function drawTutorialFlow() {
  push(); background(10, 10, 20); textAlign(CENTER, CENTER);
  if (tutorialStep === 1) {
    fill(0, 255, 255); textStyle(BOLD); textSize(28); text("🎮 戰鬥指南", width/2, height * 0.12);
    textAlign(LEFT); fill(255); textSize(18);
    let lx = width/2 - 340;
    text("【操作指令與回收】", lx, height * 0.25);
    textSize(15);
    text("• WASD / 滑鼠 : 移動方向", lx, height * 0.32);
    text("• 左鍵 / 空白鍵 : 噴射 (消耗 25%)", lx, height * 0.38);
    text("• 右鍵 / CTRL : 分裂衝刺 (消耗 50%)", lx, height * 0.44);
    fill(180); textSize(12); text("(噴出後可獵食敵人或遠程採集道具)", lx + 15, height * 0.49);
    let rx = width/2 + 20;
    fill(0, 255, 255); textStyle(BOLD); textSize(18);
    text("【戰場道具球】", rx, height * 0.25);
    textSize(15); fill(255); textStyle(NORMAL);
    text("⚡ 超級加速: 移動速度倍率可疊加", rx, height * 0.32);
    text("🛡️ 無敵護盾: 碰撞尖刺與敵人不扣血", rx, height * 0.38);
    text("🧲 強力磁鐵: 自動吸取周圍食物", rx, height * 0.44);
    text("⌛ 時光補給: 立即恢復 15 秒時間", rx, height * 0.50);
    if (millis() > tutorialLock) { textAlign(CENTER); fill(0, 255, 150); textStyle(BOLD); text("— 點擊進入本關說明 —", width/2, height * 0.88); }
  } else {
    fill(255); textStyle(BOLD); textSize(45); text("STAGE " + level, width/2, height * 0.3);
    let title = "", desc = "";
    if (level === 1) { title = "【新手練習】"; desc = "• 環境安全：敵方與尖刺障礙物均不會移動。\n• 任務：熟悉移動與進食感，快速成長。"; }
    else if (level === 2) { title = "【生存開始】"; desc = "• 威脅解鎖：敵方球體開始主動狩獵與進食進化。\n• 警告：注意別讓敵人變得比你還大。"; }
    else if (level === 3) { title = "【環境考驗】"; desc = "• 動態障礙：尖刺障礙物開始在場中高速移動。\n• 規則：不論你多大，碰到尖刺都會受傷縮小。"; }
    else if (level === 4) { title = "【重力陷阱】"; desc = "• 物理災難：戰場出現擁有強大引力的紫光黑洞。\n• 特性：黑洞會吞噬一切，包含敵人與障礙物。"; }
    else if (level === 5) { title = "【最終戰役】"; desc = "• 絕地求生：黑洞肆虐，且邊界緩緩向中心收縮。\n• 目標：在空間消失前進化為最終生命體。"; }
    fill(0, 255, 255); textSize(24); text(title, width/2, height * 0.4);
    fill(200); textSize(18); textStyle(NORMAL); text(desc, width/2, height * 0.52);
    fill(255, 100, 100); textStyle(BOLD); text("過關目標半徑: " + (80 + level * 40), width/2, height * 0.68);
    if (millis() > tutorialLock) { fill(0, 255, 150); text("— 點擊開始倒數 —", width/2, height * 0.85); }
  }
  pop();
}

function initGameData() {
  pX=0; pY=0; foods=[]; enemies=[]; pieces=[]; obstacles=[]; items=[]; holes=[]; worldSize = baseWorldSize; 
  for(let i=0;i<200;i++) spawnFood();
  for(let i=0;i<6;i++) spawnItem();
  while(enemies.length < 8) {
    let a = random(TWO_PI); let r = random(worldSize*0.8);
    let x = cos(a)*r, y = sin(a)*r;
    if (dist(0, 0, x, y) > 400) enemies.push({x:x, y:y, r:random(30,60)});
  }
  while(obstacles.length < 10) {
    let a = random(TWO_PI); let r = random(worldSize*0.6);
    let x = cos(a)*r, y = sin(a)*r;
    if (dist(0, 0, x, y) > 400) obstacles.push({x:x, y:y, r:random(60,80), vx:random(-2,2), vy:random(-2,2)});
  }
  if (level >= 4) {
    for(let i=0; i<3; i++) {
      let a = random(TWO_PI); let r = random(worldSize*0.5);
      holes.push({x: cos(a)*r, y: sin(a)*r, r: random(80, 120)});
    }
  }
}

function nextLevelSetup() {
  checkAndSaveHighScore(); level++; resetPlayerState(); gameTimer = maxTime; initGameData();
  gameState = "TUTORIAL"; tutorialStep = 2; tutorialLock = millis() + 1000;
}

function runGame() { 
  gameTimer--; updateEffectTimers();
  if (gameTimer <= 0 || pR < 8) { gameState = "DEAD"; return; } 
  handleEating(); handleMovement(); handleAILogic(); handleItems(); handlePieces(); renderGameWorld(); drawGameUI(); 
}

function handleAILogic() {
  if (level === 5) worldSize = lerp(worldSize, 600, 0.0005);
  let hasShield = activeEffects["Shield"].timer > 0;
  if (level >= 4) {
    for (let h of holes) {
      let dP = dist(pX, pY, h.x, h.y);
      if (dP < h.r * 3 && !hasShield) {
        let pull = createVector(h.x-pX, h.y-pY).setMag(map(dP, 0, h.r*3, 3, 0.2));
        pX += pull.x; pY += pull.y; if (dP < h.r * 0.8) pR -= 0.5; 
      }
    }
  }
  if (level >= 2) {
    for (let e of enemies) {
      let enemySpeed = 1.0 + level * 0.2;
      let dToPlayer = dist(pX, pY, e.x, e.y);
      if (pR > e.r * 1.1 && dToPlayer < 400) {
          let escapeV = createVector(e.x-pX, e.y-pY).setMag(enemySpeed * 1.2);
          e.x += escapeV.x; e.y += escapeV.y;
      } else {
          let v = createVector(pX-e.x, pY-e.y).setMag(enemySpeed);
          e.x += v.x; e.y += v.y;
      }
      keepInBounds(e);
    }
  }
  if (level >= 3) {
    for (let o of obstacles) {
      o.x += o.vx; o.y += o.vy;
      let d = dist(0, 0, o.x, o.y);
      if (d > worldSize - o.r) {
        let normal = createVector(o.x, o.y).normalize();
        let vel = createVector(o.vx, o.vy).reflect(normal);
        o.vx = vel.x; o.vy = vel.y;
      }
    }
  }
}

function renderGameWorld() { 
  push(); let vScale = pow(64/pR, 0.3); translate(width/2, height/2); scale(vScale); translate(-pX, -pY);
  noFill(); stroke(255, 50, 50, 150); strokeWeight(10); 
  rectMode(CENTER); rect(0, 0, worldSize * 2, worldSize * 2); 
  if (level >= 4) { for (let h of holes) { let pulse = sin(frameCount * 0.1) * 10; fill(0); stroke(150, 0, 255, 150); strokeWeight(5); ellipse(h.x, h.y, (h.r + pulse) * 2); noStroke(); fill(100, 0, 255, 30); ellipse(h.x, h.y, h.r * 6); } } 
  for (let f of foods) { fill(f.c); noStroke(); ellipse(f.x, f.y, f.r * 2); } 
  for (let p of pieces) { let c = color(p.c); c.setAlpha(150); fill(c); noStroke(); ellipse(p.x, p.y, p.r * 2); if (!p.canCollect) { fill(255, 100); textAlign(CENTER, CENTER); textSize(p.r*0.6); text("🎯", p.x, p.y); } } 
  for (let o of obstacles) {
    drawObstacleSpike(o);
    if (dist(pX, pY, o.x, o.y) < pR + o.r && activeEffects["Shield"].timer <= 0) pR = sqrt(max(100, pR * pR - 1500));
  }
  for (let it of items) { let d = ITEM_DATA[it.type]; fill(d.col); noStroke(); ellipse(it.x, it.y, it.r * 2); fill(255); textAlign(CENTER, CENTER); textSize(20); text(d.icon, it.x, it.y); } 
  for (let e of enemies) { fill(255, 50, 50); ellipse(e.x, e.y, e.r * 2); if (dist(pX, pY, e.x, e.y) < pR + e.r) { if (pR > e.r * 1.1 || activeEffects["Shield"].timer > 0) { pR = sqrt(pR * pR + e.r * e.r); currentScore += 500; e.x = randomPos(); e.y = randomPos(); e.r = random(30, 60); } else gameState = "DEAD"; } } 
  if (activeEffects["Shield"].timer > 0) { noFill(); stroke(0, 200, 255); strokeWeight(5); ellipse(pX, pY, pR * 2 + 12); } 
  fill(pColor); noStroke(); ellipse(pX, pY, pR * 2); fill(255); textAlign(CENTER, CENTER); textSize(pR * 0.4); textStyle(BOLD); text(pName, pX, pY); pop(); 
}

function updateEffectTimers() { for (let key in activeEffects) { if (activeEffects[key].timer > 0) { activeEffects[key].timer--; if (activeEffects[key].timer <= 0 && key === "Speed") activeEffects[key].mult = 1; } } }
function handleMovement() { let s = ((150/pR) + 2.5) * activeEffects["Speed"].mult; if (keyIsDown(65)) pX -= s; if (keyIsDown(68)) pX += s; if (keyIsDown(87)) pY -= s; if (keyIsDown(83)) pY += s; let v = createVector(mouseX-width/2, mouseY-height/2); if (v.mag() > 20) { v.setMag(s * 0.8); pX += v.x; pY += v.y; } pX = constrain(pX, -worldSize + pR, worldSize - pR); pY = constrain(pY, -worldSize + pR, worldSize - pR); }
function handleEating() { for (let f of foods) { let d = dist(pX, pY, f.x, f.y); if (activeEffects["Magnet"].timer > 0 && d < 300) { f.x += (pX-f.x)*0.15; f.y += (pY-f.y)*0.15; } if (d < pR) { pR = sqrt(pR*pR + 100); currentScore += 10; f.x = randomPos(); f.y = randomPos(); } } }
function handleItems() { for (let i = items.length - 1; i >= 0; i--) { let it = items[i]; if (dist(pX, pY, it.x, it.y) < pR + it.r) { applyItemEffect(it.type); items.splice(i, 1); setTimeout(spawnItem, 8000); } } }
function applyItemEffect(type) { if (type === "Time") { gameTimer = min(maxTime, gameTimer + 900); } else { let effect = activeEffects[type]; effect.timer += 480; if (type === "Speed") { if (effect.timer <= 480) effect.mult = 1.8; else effect.mult *= 1.4; } } }
function drawGameUI() { resetMatrix(); let targetR = 80 + level * 40; fill(50); noStroke(); rect(width/2-100, 20, 200, 15, 5); fill(255, 50, 50); rect(width/2-100, 20, map(gameTimer, 0, maxTime, 0, 200), 15, 5); fill(255); textAlign(CENTER); textSize(12); textStyle(BOLD); text(ceil(gameTimer/60) + "s", width/2, 32); fill(0, 180); rect(20, 50, 260, 160, 15); fill(255, 30); rect(35, 75, 230, 12, 5); fill(0, 255, 255); rect(35, 75, map(constrain(pR, 40, targetR), 40, targetR, 0, 230), 12, 5); fill(255); textAlign(LEFT); textSize(14); text("進度: " + floor(pR) + " / " + targetR, 40, 70); let yOff = 105; for (let key in activeEffects) { let ef = activeEffects[key]; if (ef.timer > 0) { let d = ITEM_DATA[key]; fill(d.col); text(d.icon + " " + d.name + ": " + ceil(ef.timer/60) + "s", 40, yOff); yOff += 25; } } if (pR >= targetR) { if (level === 5) gameState = "WIN"; else nextLevelSetup(); } }
function drawStartScreen() { textAlign(CENTER); fill(255, 50, 50); textSize(50); textStyle(BOLD); text("GROW OR DIE", width/2, height/2 - 180); fill(0, 255, 255); textSize(24); text("吞噬法則", width/2, height/2 - 140); fill(255, 15); noStroke(); rect(width/2 - 120, height/2 + 120, 240, 80, 15); fill(255, 200, 0); textSize(18); text("🏆 PERSONAL BEST", width/2, height/2 + 145); fill(255); textSize(16); textStyle(NORMAL); text(`最高等級: Lv.${maxLevel}   最高分數: ${highScore}`, width/2, height/2 + 175); }
function drawDeadScreen() { if (gameState === "DEAD") { checkAndSaveHighScore(); background(0, 220); fill(255, 0, 0); textAlign(CENTER); textSize(50); text("GAME OVER", width/2, height/2); fill(255); textSize(20); text("點擊畫面返回主選單", width/2, height/2 + 50); if (mouseIsPressed) resetToMenu(); } }
function drawWinScreen() { if (gameState === "WIN") { checkAndSaveHighScore(); background(0, 100, 0, 200); fill(255); textAlign(CENTER); textSize(60); text("🏆 YOU WIN!", width/2, height/2); if(mouseIsPressed) resetToMenu(); } }
function checkAndSaveHighScore() { if (currentScore > highScore) { highScore = floor(currentScore); localStorage.setItem("ballGame_highScorePoints", highScore); } if (level > maxLevel) { maxLevel = level; localStorage.setItem("ballGame_maxLevel", maxLevel); } }
function resetPlayerState() { pR = 40; activeEffects.Speed.mult = 1; activeEffects.Speed.timer = 0; activeEffects.Shield.timer = 0; activeEffects.Magnet.timer = 0; }
function resetToMenu() { checkAndSaveHighScore(); level = 1; resetPlayerState(); currentScore = 0; showStartUI(); gameState = "START"; }
function spawnFood() { let a = random(TWO_PI); let r = random(worldSize-20); foods.push({x:cos(a)*r, y:sin(a)*r, r:random(5,12), c:color(random(255),random(255),random(255))}); }
function spawnItem() { let k=Object.keys(ITEM_DATA); let t=random(k); let a=random(TWO_PI); let r=random(worldSize*0.8); items.push({x:cos(a)*r, y:sin(a)*r, r:25, type:t}); }
function drawObstacleSpike(o) { push(); translate(o.x, o.y); rotate(frameCount*0.02); fill(50, 150, 50, 150); stroke(0, 255, 0); beginShape(); for(let i=0;i<16;i++){let r=(i%2===0)?o.r:o.r*0.6; vertex(cos(PI/8*i)*r, sin(PI/8*i)*r);} endShape(CLOSE); pop(); }
function randomPos() { return random(-worldSize * 0.7, worldSize * 0.7); }
function keepInBounds(obj) { let d = dist(0, 0, obj.x, obj.y); if (d > worldSize - obj.r) { let v = createVector(obj.x, obj.y).setMag(worldSize - obj.r); obj.x = v.x; obj.y = v.y; } }
function showStartUI() { if (nameInput) return; nameInput = createInput(pName); nameInput.position(width/2-80, height/2-100); colorPicker = createColorPicker(pColor); colorPicker.position(width/2-80, height/2-60); startBtn = createButton('進入戰場'); startBtn.position(width/2-80, height/2-10); startBtn.mousePressed(() => { pName = nameInput.value(); pColor = colorPicker.color().toString(); localStorage.setItem("ballGame_pName", pName); localStorage.setItem("ballGame_pColor", pColor); nameInput.remove(); colorPicker.remove(); startBtn.remove(); nameInput = null; initGameData(); gameState = "TUTORIAL"; tutorialStep = 1; tutorialLock = millis() + 1000; }); }
function drawCountdownOverlay() { push(); resetMatrix(); fill(0, 150); rect(0, 0, width, height); textAlign(CENTER, CENTER); fill(255); textSize(120); textStyle(BOLD); text(countdown, width/2, height/2); if (frameCount % 60 === 0) { countdown--; if (countdown <= 0) gameState = "PLAYING"; } pop(); }
function mousePressed() { if (gameState === "TUTORIAL" && millis() > tutorialLock) { if (tutorialStep === 1) { tutorialStep = 2; tutorialLock = millis() + 800; } else { countdown = 3; gameState = "COUNTDOWN"; } } if (gameState === "PLAYING") { if (mouseButton === LEFT) ejectSmallBall(); if (mouseButton === RIGHT) splitInHalf(); } }
function keyPressed() { if (gameState === "PLAYING") { if (key === ' ') ejectSmallBall(); if (keyCode === CONTROL) splitInHalf(); } }
function ejectSmallBall() { if (pR < 30) return; let lossR = pR * 0.25; pR = sqrt(pR*pR - lossR*lossR); let v = createVector(mouseX-width/2, mouseY-height/2).setMag(15); pieces.push({x:pX,y:pY,r:lossR,vx:v.x,vy:v.y,c:color(pColor),canCollect:false,spawnTime:millis()}); }
function splitInHalf() { if (pR < 50) return; let lossR = pR * 0.5; pR = sqrt(pR*pR - lossR*lossR); let v = createVector(mouseX-width/2, mouseY-height/2).setMag(25); pieces.push({x:pX,y:pY,r:lossR,vx:v.x,vy:v.y,c:color(pColor),canCollect:false,spawnTime:millis()}); }
document.oncontextmenu = () => false;