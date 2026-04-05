const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game Settings
canvas.width = 1024;
canvas.height = 768;

const GRAVITY = 0.5;
const JUMP_FORCE = -12;
const SPEED = 6;
const ARROW_SPEED = 12;

let score = 0;
let gameStarted = false;
let currentLevelIndex = 1;
const MAX_BOUNCES = 5; // Support slightly more bounces for tougher puzzles
const MAX_LEVELS = 4;

// Asset Loading
const sprites = {
    monkey: new Image(),
    banana: new Image(),
    background: new Image(),
    platform: new Image(),
    arrow: new Image()
};

sprites.monkey.src = 'assets/sprites/Artboard 6@300x.png';
sprites.banana.src = 'assets/sprites/Artboard 6 copy@300x.png';
sprites.platform.src = 'assets/sprites/platform.png';
sprites.arrow.src = 'assets/sprites/arrow.png';

let assetsLoaded = 0;
const totalAssets = Object.keys(sprites).length;

function onAssetLoad() {
    assetsLoaded++;
    // If all assets are loaded or failed to load, start the game
    if (assetsLoaded === totalAssets) {
        if (!gameStarted) {
            init();
            requestAnimationFrame(gameLoop);
        }
    }
}

Object.values(sprites).forEach(img => {
    img.onload = onAssetLoad;
    img.onerror = () => {
        console.warn(`Asset failed to load: ${img.src}. Continuing anyway.`);
        onAssetLoad();
    };
});

// Fail-safe timeout (3 seconds) to ensure the game starts even if assets are slow
setTimeout(() => {
    if (assetsLoaded < totalAssets) {
        console.warn("Asset loading timed out. Forcing game start.");
        init();
        requestAnimationFrame(gameLoop);
    }
}, 3000);

// Input Handling
const keys = {};
window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// Classes
class Player {
    constructor() {
        this.width = 120;
        this.height = 120;
        this.x = 150;
        this.y = canvas.height - 300;
        this.vx = 0;
        this.vy = 0;
        this.onGround = false;
        this.facing = 1; // 1 for right, -1 for left
    }

    update() {
        // Movement
        if (keys['a']) {
            this.vx = -SPEED;
            this.facing = -1;
        } else if (keys['d']) {
            this.vx = SPEED;
            this.facing = 1;
        } else {
            this.vx = 0;
        }

        // Jump
        if (keys['w'] && this.onGround) {
            this.vy = JUMP_FORCE;
            this.onGround = false;
        }

        // Gravity
        this.vy += GRAVITY;
        this.x += this.vx;
        this.y += this.vy;

        // Ground Collision
        if (this.y + this.height > canvas.height - 100) {
            this.y = canvas.height - 100 - this.height;
            this.vy = 0;
            this.onGround = true;
        }

        // Canvas Bounds
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > canvas.width) this.x = canvas.width - this.width;
    }

    draw() {
        ctx.save();
        if (this.facing === -1) {
            ctx.scale(-1, 1);
            ctx.drawImage(sprites.monkey, -this.x - this.width, this.y, this.width, this.height);
        } else {
            ctx.drawImage(sprites.monkey, this.x, this.y, this.width, this.height);
        }
        ctx.restore();
    }
}

class Arrow {
    constructor(x, y, dx, dy) {
        this.x = x;
        this.y = y;
        this.width = 40;
        this.height = 15;
        this.vx = dx * ARROW_SPEED;
        this.vy = dy * ARROW_SPEED;
        this.active = true;
        this.angle = Math.atan2(dy, dx);
        this.bounceCount = 0;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;

        // Bounce off screen walls
        if (this.x <= 0 || this.x + this.width >= canvas.width) {
            this.vx *= -0.95; // Slight friction
            this.bounceCount++;
        }
        if (this.y <= 0 || this.y + this.height >= canvas.height) {
            this.vy *= -0.95;
            this.bounceCount++;
        }

        // Platform bounce logic
        platforms.forEach(p => {
            if (this.x < p.x + p.width && this.x + this.width > p.x &&
                this.y < p.y + p.height && this.y + this.height > p.y) {
                
                // Determine bounce side based on previous position and velocity
                const fromTop = Math.abs(this.y + this.height - p.y);
                const fromBottom = Math.abs(this.y - (p.y + p.height));
                const fromLeft = Math.abs(this.x + this.width - p.x);
                const fromRight = Math.abs(this.x - (p.x + p.width));
                const min = Math.min(fromTop, fromBottom, fromLeft, fromRight);

                // Ricochet Fix: Only bounce if moving towards the surface
                if (min === fromTop && this.vy > 0) this.vy *= -0.95;
                else if (min === fromBottom && this.vy < 0) this.vy *= -0.95;
                else if (min === fromLeft && this.vx > 0) this.vx *= -0.95;
                else if (min === fromRight && this.vx < 0) this.vx *= -0.95;

                this.bounceCount++;
                // Push out to avoid stucking (with velocity awareness)
                if (min === fromTop) this.y = p.y - this.height;
                if (min === fromBottom) this.y = p.y + p.height;
                if (min === fromLeft) this.x = p.x - this.width;
                if (min === fromRight) this.x = p.x + this.width;

                this.angle = Math.atan2(this.vy, this.vx);
            }
        });

        if (this.bounceCount > MAX_BOUNCES) this.active = false;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.drawImage(sprites.arrow, -this.width/2, -this.height/2, this.width, this.height);
        ctx.restore();
    }
}

class Banana {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 60;
        this.height = 60;
        this.active = true;
        this.bobOffset = Math.random() * Math.PI * 2;
    }

    draw() {
        const bounce = Math.sin(Date.now() / 300 + this.bobOffset) * 10;
        ctx.drawImage(sprites.banana, this.x, this.y + bounce, this.width, this.height);
    }

    checkHit(arrow) {
        if (!this.active) return false;
        const hit = arrow.x > this.x && arrow.x < this.x + this.width &&
                    arrow.y > this.y && arrow.y < this.y + this.height;
        if (hit) {
            this.active = false;
            return true;
        }
        return false;
    }
}

class Platform {
    constructor(x, y, w, h) {
        this.x = x;
        this.y = y;
        this.width = w;
        this.height = h;
    }

    draw() {
        // Organic Dirt Body (Deep mossy brown)
        const dirtGrad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
        dirtGrad.addColorStop(0, '#2d1e0c'); // Top dirt
        dirtGrad.addColorStop(1, '#0f1807'); // Deep soil
        ctx.fillStyle = dirtGrad;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // Lush Grass/Moss Top (The bright green layer)
        ctx.fillStyle = '#4c7a34'; 
        ctx.fillRect(this.x, this.y, this.width, 12);
        
        // Add organic "lumpy" moss effect (Screenshot accuracy)
        ctx.fillStyle = '#5c8f3e';
        for (let i = 0; i < this.width; i += 30) {
            ctx.beginPath();
            ctx.arc(this.x + i, this.y + 6, 12, 0, Math.PI, true);
            ctx.fill();
        }

        // Add small ferns/bushes on the platforms
        ctx.fillStyle = '#2e4d23';
        for (let i = 20; i < this.width; i += 80) {
            ctx.beginPath();
            ctx.moveTo(this.x + i, this.y);
            ctx.lineTo(this.x + i - 15, this.y - 25);
            ctx.lineTo(this.x + i + 15, this.y - 25);
            ctx.closePath();
            ctx.fill();
        }
    }

    checkCollision(player) {
        // Vertical Collision (Top & Bottom)
        if (player.x + player.width > this.x && player.x < this.x + this.width) {
            // Landing on top
            if (player.vy >= 0 && player.y + player.height <= this.y + 10 && player.y + player.height + player.vy >= this.y) {
                player.y = this.y - player.height;
                player.vy = 0;
                player.onGround = true;
                return true;
            }
            // Bonking head (Bottom collision)
            if (player.vy < 0 && player.y >= this.y + this.height - 10 && player.y + player.vy <= this.y + this.height) {
                player.y = this.y + this.height;
                player.vy = 0;
            }
        }

        // Horizontal Collision (Sides)
        if (player.y + player.height > this.y + 5 && player.y < this.y + this.height - 5) {
            // Left side of platform
            if (player.vx > 0 && player.x + player.width <= this.x + 10 && player.x + player.width + player.vx >= this.x) {
                player.x = this.x - player.width;
                player.vx = 0;
            }
            // Right side of platform
            if (player.vx < 0 && player.x >= this.x + this.width - 10 && player.x + player.vx <= this.x + this.width) {
                player.x = this.x + this.width;
                player.vx = 0;
            }
        }
        return false;
    }
}

// Game State
let player;
let platforms = [];
let bananas = [];
let arrows = [];

function init() {
    loadLevel(1);
}

function loadLevel(levelIndex) {
    currentLevelIndex = levelIndex;
    platforms = [];
    bananas = [];
    arrows = [];
    score = 0;
    player = new Player();
    
    // Reset inputs
    Object.keys(keys).forEach(k => keys[k] = false);
    
    // Update HTML display
    document.getElementById('score-display').innerText = `Score: ${score}`;
    if (document.getElementById('level-num')) {
        document.getElementById('level-num').innerText = levelIndex;
    }
    if (document.querySelector('.level-info')) {
        document.querySelector('.level-info').innerText = `${levelIndex} / 10`;
    }

    switch(levelIndex) {
        case 1:
            // Precision Level 1: Standard Gap (Screenshot Match)
            platforms.push(new Platform(-50, 750, 450, 150)); // Left low ledge
            platforms.push(new Platform(630, 630, 500, 250)); // Right high ledge
            platforms.push(new Platform(-40, 0, 50, 800)); // Left boundary
            player.x = 220; // Position monkey exactly like screenshot
            player.y = 560;
            bananas.push(new Banana(800, 480)); // Screaming banana on top ledge
            break;
        case 2:
            // Precision Level 2: Triple Island (Screenshot 2)
            platforms.push(new Platform(60, 680, 240, 88)); // Left Mid
            platforms.push(new Platform(392, 710, 240, 58)); // Middle Low
            platforms.push(new Platform(724, 680, 240, 88)); // Right Mid
            player.x = 482; // Start on low middle platform
            player.y = 590;
            bananas.push(new Banana(180, 600)); // Left target
            bananas.push(new Banana(850, 600)); // Right target
            break;
        case 3:
            // Precision Level 3: The Pit (Screenshot 3)
            platforms.push(new Platform(0, 0, 50, 768)); // Left wall
            platforms.push(new Platform(0, 718, 1024, 50)); // Ground
            platforms.push(new Platform(400, 450, 50, 318)); // Mid wall vertical
            platforms.push(new Platform(400, 450, 624, 50)); // Mid wall horizontal ledge
            player.x = 150; // In the pit
            player.y = 600;
            bananas.push(new Banana(850, 370)); // High target
            break;
        case 4:
            // Precision Level 4: The Chamber (Screenshot 4)
            platforms.push(new Platform(0, 0, 40, 768)); // Left
            platforms.push(new Platform(984, 0, 40, 768)); // Right
            platforms.push(new Platform(0, 0, 1024, 40)); // Ceiling
            platforms.push(new Platform(0, 728, 1024, 40)); // Floor
            // Divider shape
            platforms.push(new Platform(250, 300, 524, 40)); // Middle horizontal
            platforms.push(new Platform(250, 300, 40, 428)); // Left leg
            platforms.push(new Platform(734, 300, 40, 428)); // Right leg
            player.x = 512; // Bottom middle
            player.y = 600;
            bananas.push(new Banana(120, 110)); // Top left pocket
            bananas.push(new Banana(904, 110)); // Top right pocket
            break;
        case 5:
            // Precision Level 5: Double T-Platforms (Screenshot 5)
            platforms.push(new Platform(200, 500, 40, 268)); // Left base vertical
            platforms.push(new Platform(100, 460, 240, 40)); // Left top horizontal
            platforms.push(new Platform(784, 500, 40, 268)); // Right base vertical
            platforms.push(new Platform(684, 460, 240, 40)); // Right top horizontal
            player.x = 512; // Bottom middle between pillars
            player.y = 610;
            bananas.push(new Banana(220, 380)); // Left top target
            bananas.push(new Banana(804, 380)); // Right top target
            break;
        case 6:
            // Precision Level 6: Descending Steps (Screenshot 6)
            platforms.push(new Platform(724, 300, 300, 468)); // High Right platform
            platforms.push(new Platform(500, 650, 224, 118)); // Mid step
            platforms.push(new Platform(250, 700, 250, 68)); // Lower step
            platforms.push(new Platform(0, 740, 250, 28)); // Leftmost ledge
            player.x = 880; // Elf high on right
            player.y = 180;
            bananas.push(new Banana(125, 660)); 
            bananas.push(new Banana(375, 570)); 
            bananas.push(new Banana(612, 530));
            break;
        case 7:
            // Precision Level 7: Mountain Peak (Screenshot 7)
            platforms.push(new Platform(0, 0, 300, 220)); // Ceiling Left
            platforms.push(new Platform(724, 0, 300, 220)); // Ceiling Right
            platforms.push(new Platform(250, 680, 524, 88)); // Central Hill
            platforms.push(new Platform(0, 740, 1024, 28)); // Base Floor
            platforms.push(new Platform(100, 540, 150, 40)); // Left floating
            platforms.push(new Platform(774, 540, 150, 40)); // Right floating
            player.x = 512;
            player.y = 590;
            bananas.push(new Banana(175, 470)); 
            bananas.push(new Banana(849, 470));
            break;
        case 8:
            // Precision Level 8: Diagonal Slope (Screenshot 8)
            platforms.push(new Platform(0, 0, 1024, 280)); // Large Ceiling
            platforms.push(new Platform(0, 680, 220, 88)); // Left ledge
            // Smooth ramp using dense block layers
            for(let i=0; i<6; i++) {
                platforms.push(new Platform(400 + i*100, 680 - i*80, 124, 88 + i*80));
            }
            player.x = 110; 
            player.y = 600;
            bananas.push(new Banana(500, 520)); 
            bananas.push(new Banana(700, 350)); 
            bananas.push(new Banana(950, 250));
            break;
        case 9:
            // Precision Level 9: Giant L-Rock (Screenshot 9)
            platforms.push(new Platform(0, 0, 1024, 60)); // Top wall
            platforms.push(new Platform(0, 708, 1024, 60)); // Bottom wall
            platforms.push(new Platform(0, 0, 60, 768)); // Left wall
            platforms.push(new Platform(964, 0, 60, 768)); // Right wall
            // Giant L-block maze
            platforms.push(new Platform(250, 200, 600, 300)); // Head
            platforms.push(new Platform(250, 500, 150, 208)); // Tail
            player.x = 850; // Bottom right pocket
            player.y = 600;
            bananas.push(new Banana(120, 120)); 
            bananas.push(new Banana(120, 640));
            break;
        case 10:
            // Precision Level 10: Narrow Shaft (Screenshot 10)
            platforms.push(new Platform(0, 0, 380, 650)); // Left wall block
            platforms.push(new Platform(644, 0, 380, 650)); // Right wall block
            platforms.push(new Platform(0, 650, 1024, 118)); // Bottom floor
            player.x = 512; // Middle of shaft
            player.y = 530;
            bananas.push(new Banana(250, 570)); // Left pocket
            bananas.push(new Banana(774, 570)); // Right pocket
            break;
    }
}

// Shooting
function shoot(targetX, targetY) {
    const dx = targetX - (player.x + player.width / 2);
    const dy = targetY - (player.y + player.height / 2);
    const dist = Math.sqrt(dx*dx + dy*dy);
    
    arrows.push(new Arrow(player.x + player.width/2, player.y + player.height/2, dx/dist, dy/dist));
}

// Start Screen Handler
document.getElementById('start-screen').addEventListener('click', () => {
    document.getElementById('start-screen').style.opacity = '0';
    setTimeout(() => {
        document.getElementById('start-screen').style.display = 'none';
        document.getElementById('level-selection').style.display = 'flex';
    }, 500);
});

// Level Selection Handler
document.querySelectorAll('.level-btn.active').forEach(btn => {
    btn.addEventListener('click', () => {
        document.getElementById('level-selection').style.opacity = '0';
        setTimeout(() => {
            document.getElementById('level-selection').style.display = 'none';
            document.getElementById('ui').style.display = 'flex';
            gameStarted = true;
        }, 500);
    });
});

canvas.addEventListener('mousedown', e => {
    if (!gameStarted) return;
    const rect = canvas.getBoundingClientRect();
    shoot(e.clientX - rect.left, e.clientY - rect.top);
});

// Update game loop to handle shooting with space
// We'll shoot in the direction player is facing if space is pressed
let spaceWasDown = false;
function handleSpaceShot() {
    if (keys[' '] && !spaceWasDown) {
        shoot(player.x + player.width/2 + player.facing * 100, player.y + player.height/2);
        spaceWasDown = true;
    }
    if (!keys[' ']) spaceWasDown = false;
}

function showClearScreen() {
    document.getElementById('level-clear').style.display = 'flex';
    document.getElementById('final-score').innerText = score;
    document.getElementById('cleared-level').innerText = currentLevelIndex;
    
    // Disable next button if at last level
    if (currentLevelIndex >= MAX_LEVELS) {
        document.getElementById('next-level-btn').style.display = 'none';
        const titleH2 = document.querySelector('.clear-card h2');
        if (titleH2) titleH2.innerText = 'GAME COMPLETE!';
    } else {
        const nextBtn = document.getElementById('next-level-btn');
        if (nextBtn) nextBtn.style.display = 'block';
        const titleH2 = document.querySelector('.clear-card h2');
        if (titleH2) titleH2.innerText = 'STAGE CLEAR!';
    }
    gameStarted = false;
}

document.getElementById('next-level-btn').onclick = () => {
    document.getElementById('level-clear').style.display = 'none';
    loadLevel(currentLevelIndex + 1);
    gameStarted = true;
};

document.getElementById('retry-level-btn').onclick = () => {
    document.getElementById('level-clear').style.display = 'none';
    loadLevel(currentLevelIndex);
    gameStarted = true;
};

document.getElementById('home-btn').onclick = () => {
    document.getElementById('level-clear').style.display = 'none';
    document.getElementById('ui').style.display = 'none';
    document.getElementById('level-selection').style.display = 'flex';
    document.getElementById('level-selection').style.opacity = '1';
    gameStarted = false;
};

function gameLoop() {
    if (!gameStarted && document.getElementById('level-clear').style.display !== 'flex') {
        // Just clear and draw a simple scene if needed
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0, '#1a2a6c');
        grad.addColorStop(1, '#b21f1f');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        requestAnimationFrame(gameLoop);
        return;
    }

    // Clear and draw Dynamic Forest Background
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 1. Lush Jungle/Mist Background
    const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    skyGrad.addColorStop(0, '#1a2a0c'); // Deep jungle hunter green top
    skyGrad.addColorStop(0.5, '#385e26'); // Middle jungle green
    skyGrad.addColorStop(1, '#1d3314'); // Darker swampy green bottom
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Distant Trees (Parallax style)
    ctx.fillStyle = 'rgba(10, 20, 5, 0.4)';
    for (let i = 0; i < canvas.width; i += 180) {
        ctx.fillRect(i + 40, 0, 60, canvas.height);
        // Distant hanging vines
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.moveTo(i + 70, 0);
        ctx.bezierCurveTo(i + 150, 200, i - 150, 400, i + 70, 768);
        ctx.stroke();
    }

    // 3. Middleground Tropical Branches
    ctx.fillStyle = '#0f1807'; 
    for (let i = -100; i < canvas.width; i += 400) {
        ctx.fillRect(i + 150, 0, 100, canvas.height);
        // Stylized Branches
        ctx.beginPath();
        ctx.moveTo(i + 200, 300);
        ctx.lineTo(i + 350, 250);
        ctx.lineWidth = 25;
        ctx.strokeStyle = '#0f1807';
        ctx.stroke();
    }

    // 4. Jungle Atmosphere (Swamp Mist)
    const mistGrad = ctx.createLinearGradient(0, 400, 0, 768);
    mistGrad.addColorStop(0, 'transparent');
    mistGrad.addColorStop(1, 'rgba(40, 80, 20, 0.5)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Update & Draw Platforms
    platforms.forEach(p => {
        p.draw();
        p.checkCollision(player);
    });

    // Update & Draw Player
    player.update();
    handleSpaceShot();
    player.draw();

    // Arrows
    for (let i = arrows.length - 1; i >= 0; i--) {
        const arrow = arrows[i];
        arrow.update();
        if (!arrow.active) {
            arrows.splice(i, 1);
            continue;
        }
        arrow.draw();

        // Hit bananas
        bananas.forEach(b => {
            if (b.checkHit(arrow)) {
                arrow.active = false;
                score += 10;
            }
        });
    }

    // Bananas
    bananas.forEach(b => {
        if (b.active) {
            b.draw();
            // Player collision (pick up by walking over)
            if (player.x < b.x + b.width &&
                player.x + player.width > b.x &&
                player.y < b.y + b.height &&
                player.y + player.height > b.y) {
                b.active = false;
                score += 10;
            }
        }
    });

    // Check if level clear
    if (bananas.filter(b => b.active).length === 0) {
        if (!document.getElementById('level-clear').style.display || 
            document.getElementById('level-clear').style.display === 'none') {
            setTimeout(showClearScreen, 500);
        }
    }

    requestAnimationFrame(gameLoop);
}
