import './style.css'

type Vec = { x: number; y: number }

type HeroKey = 'nazar' | 'marta'

type EnemyType = 'infected.clerk' | 'red.tape.deacon' | 'ink.notary'

type Enemy = {
  pos: Vec
  speed: number
  hp: number
  radius: number
  type: EnemyType
}

type Assets = {
  bg: HTMLImageElement | null
  shrine: HTMLImageElement | null
  player: Record<HeroKey, HTMLImageElement | null>
  enemy: Record<EnemyType, HTMLImageElement | null>
  npc: HTMLImageElement | null
}

const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('Missing #app container')

app.innerHTML = `
  <div class="layout">
    <section class="main-panel">
      <div class="header">
        <div>
          <h1>MAUSOLEUM 2.2: LANCHYN</h1>
          <p class="subtitle">Deployment-safe first slice. Назар проривається крізь заражений поріг Ланчина, Бористелан допомагає, а святилище дає змогу змінити героя.</p>
        </div>
        <div class="stats">
          <span class="badge" id="heroLabel">Герой: Назар</span>
          <span class="badge" id="waveLabel">Хвиля: 1</span>
          <span class="badge" id="scoreLabel">Очки: 0</span>
          <span class="badge" id="sealLabel">Печатка: 100</span>
          <span class="badge" id="lifeLabel">Життя: 100</span>
        </div>
      </div>
      <canvas id="game" width="1280" height="720"></canvas>
      <div class="controls">
        <div class="controls-row">
          <button id="switchHero">Змінити героя (H)</button>
          <button id="restartGame" class="secondary">Почати знову (R)</button>
        </div>
        <div class="info-card">
          <strong>Керування:</strong> WASD / стрілки — рух, пробіл або клік — удар, H — змінити героя, R — рестарт.
        </div>
      </div>
    </section>

    <aside class="side-panel">
      <div class="info-card">
        <h2>Герої</h2>
        <div class="character-strip">
          <div class="character-card">
            <img src="${asset('assets/textures/heroes/nazar.png')}" alt="Назар" />
            <div class="label">Назар</div>
          </div>
          <div class="character-card">
            <img src="${asset('assets/textures/heroes/marta.png')}" alt="Марта" />
            <div class="label">Марта</div>
          </div>
        </div>
      </div>

      <div class="info-card">
        <h3>Бористелан</h3>
        <img class="side-portrait" src="${asset('assets/textures/npc/borystelan.png')}" alt="Бористелан" />
        <p class="note">Допоміжний NPC. У цій збірці він відображений у панелі та з’являється в лорному блоці, а святилище в центрі дає швидкий герой-своп.</p>
      </div>

      <div class="info-card">
        <h3>Що всередині ZIP</h3>
        <ul class="clean">
          <li>виправлений <code>src/</code>, щоб build не падав</li>
          <li>правильний <code>base</code> для GitHub Pages</li>
          <li>готовий workflow для <code>dist</code>-deploy</li>
          <li>папки <code>public/assets/...</code> уже створені</li>
          <li>твої картинки вже розкладені по папках</li>
        </ul>
      </div>
    </aside>
  </div>
`

const canvas = document.querySelector<HTMLCanvasElement>('#game')
const heroLabel = document.querySelector<HTMLSpanElement>('#heroLabel')
const waveLabel = document.querySelector<HTMLSpanElement>('#waveLabel')
const scoreLabel = document.querySelector<HTMLSpanElement>('#scoreLabel')
const sealLabel = document.querySelector<HTMLSpanElement>('#sealLabel')
const lifeLabel = document.querySelector<HTMLSpanElement>('#lifeLabel')
const switchHeroButton = document.querySelector<HTMLButtonElement>('#switchHero')
const restartButton = document.querySelector<HTMLButtonElement>('#restartGame')

if (!canvas || !heroLabel || !waveLabel || !scoreLabel || !sealLabel || !lifeLabel || !switchHeroButton || !restartButton) {
  throw new Error('UI initialization failed')
}

const ctx = canvas.getContext('2d')
if (!ctx) throw new Error('Canvas 2D not available')

const center: Vec = { x: canvas.width / 2, y: canvas.height / 2 }
const shrinePos: Vec = { x: center.x, y: center.y + 120 }

const heroStats: Record<HeroKey, { speed: number; maxLife: number; attackRange: number; color: string; label: string }> = {
  nazar: { speed: 255, maxLife: 100, attackRange: 170, color: '#7bff62', label: 'Назар' },
  marta: { speed: 285, maxLife: 85, attackRange: 210, color: '#ffe66d', label: 'Марта' },
}

const assets: Assets = {
  bg: null,
  shrine: null,
  player: { nazar: null, marta: null },
  enemy: {
    'infected.clerk': null,
    'red.tape.deacon': null,
    'ink.notary': null,
  },
  npc: null,
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
}

const player = {
  hero: 'nazar' as HeroKey,
  pos: { x: center.x - 260, y: center.y + 140 },
  radius: 26,
  cooldown: 0,
  life: heroStats.nazar.maxLife,
}

let keys = new Set<string>()
let mouse: Vec = { ...center }
let enemies: Enemy[] = []
let score = 0
let wave = 1
let seal = 100
let spawnBudget = 7
let spawnTimer = 0
let previous = performance.now()
let gameOver = false
let victory = false
let roomIndex = 1

function currentHeroStats() {
  return heroStats[player.hero]
}

function setHero(hero: HeroKey) {
  player.hero = hero
  player.life = Math.min(player.life, heroStats[hero].maxLife)
  heroLabel.textContent = `Герой: ${heroStats[hero].label}`
}

function toggleHero() {
  setHero(player.hero === 'nazar' ? 'marta' : 'nazar')
}

function resetGame() {
  player.pos = { x: center.x - 260, y: center.y + 140 }
  player.cooldown = 0
  setHero('nazar')
  player.life = heroStats.nazar.maxLife
  enemies = []
  score = 0
  wave = 1
  seal = 100
  spawnBudget = 7
  spawnTimer = 0
  previous = performance.now()
  gameOver = false
  victory = false
  roomIndex = 1
}

function randomEnemyType(): EnemyType {
  const pool: EnemyType[] = ['infected.clerk', 'red.tape.deacon', 'ink.notary']
  return pool[Math.floor(Math.random() * pool.length)]
}

function randomEdgeSpawn(): Vec {
  const side = Math.floor(Math.random() * 4)
  if (side === 0) return { x: Math.random() * canvas.width, y: -40 }
  if (side === 1) return { x: canvas.width + 40, y: Math.random() * canvas.height }
  if (side === 2) return { x: Math.random() * canvas.width, y: canvas.height + 40 }
  return { x: -40, y: Math.random() * canvas.height }
}

function spawnEnemy() {
  const type = randomEnemyType()
  const baseSpeed = type === 'red.tape.deacon' ? 95 : type === 'ink.notary' ? 108 : 88
  const baseHp = type === 'ink.notary' ? 2.1 : type === 'red.tape.deacon' ? 1.8 : 1.4
  enemies.push({
    pos: randomEdgeSpawn(),
    speed: baseSpeed + wave * 4,
    hp: baseHp + wave * 0.2,
    radius: 22,
    type,
  })
}

function attack() {
  if (player.cooldown > 0 || gameOver || victory) return
  player.cooldown = 0.25

  const dx = mouse.x - player.pos.x
  const dy = mouse.y - player.pos.y
  const length = Math.hypot(dx, dy) || 1
  const nx = dx / length
  const ny = dy / length
  const range = currentHeroStats().attackRange

  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i]
    const ex = enemy.pos.x - player.pos.x
    const ey = enemy.pos.y - player.pos.y
    const projection = ex * nx + ey * ny
    const distToRay = Math.abs(ex * ny - ey * nx)
    if (projection > 0 && projection < range && distToRay < 42) {
      enemy.hp -= player.hero === 'marta' ? 1.4 : 1.1
      if (enemy.hp <= 0) {
        enemies.splice(i, 1)
        score += 10
      }
    }
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase()
  keys.add(key)
  if (event.key === ' ') attack()
  if (key === 'h') toggleHero()
  if (key === 'r') resetGame()
})
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()))
canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect()
  mouse = {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  }
})
canvas.addEventListener('click', attack)
switchHeroButton.addEventListener('click', toggleHero)
restartButton.addEventListener('click', resetGame)

function clampPlayer() {
  player.pos.x = Math.max(30, Math.min(canvas.width - 30, player.pos.x))
  player.pos.y = Math.max(40, Math.min(canvas.height - 30, player.pos.y))
}

function heroAtShrine(): boolean {
  return Math.hypot(player.pos.x - shrinePos.x, player.pos.y - shrinePos.y) < 88
}

function updateHud() {
  heroLabel.textContent = `Герой: ${currentHeroStats().label}`
  waveLabel.textContent = `Хвиля: ${wave}`
  scoreLabel.textContent = `Очки: ${score}`
  sealLabel.textContent = `Печатка: ${seal}`
  lifeLabel.textContent = `Життя: ${Math.max(0, Math.round(player.life))}`
}

function update(dt: number) {
  if (gameOver || victory) {
    updateHud()
    return
  }

  let vx = 0
  let vy = 0
  if (keys.has('w') || keys.has('arrowup')) vy -= 1
  if (keys.has('s') || keys.has('arrowdown')) vy += 1
  if (keys.has('a') || keys.has('arrowleft')) vx -= 1
  if (keys.has('d') || keys.has('arrowright')) vx += 1
  const n = Math.hypot(vx, vy) || 1
  player.pos.x += (vx / n) * currentHeroStats().speed * dt
  player.pos.y += (vy / n) * currentHeroStats().speed * dt
  clampPlayer()

  player.cooldown = Math.max(0, player.cooldown - dt)

  if (heroAtShrine()) {
    player.life = Math.min(currentHeroStats().maxLife, player.life + 12 * dt)
  }

  spawnTimer -= dt
  if (spawnBudget > 0 && spawnTimer <= 0) {
    spawnEnemy()
    spawnBudget -= 1
    spawnTimer = Math.max(0.2, 0.85 - wave * 0.03)
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i]
    const target = center
    const dx = target.x - enemy.pos.x
    const dy = target.y - enemy.pos.y
    const dist = Math.hypot(dx, dy) || 1
    enemy.pos.x += (dx / dist) * enemy.speed * dt
    enemy.pos.y += (dy / dist) * enemy.speed * dt

    const toPlayer = Math.hypot(player.pos.x - enemy.pos.x, player.pos.y - enemy.pos.y)
    if (toPlayer < player.radius + enemy.radius) {
      player.life -= enemy.type === 'red.tape.deacon' ? 18 : 12
      enemies.splice(i, 1)
      continue
    }

    const toSeal = Math.hypot(center.x - enemy.pos.x, center.y - enemy.pos.y)
    if (toSeal < 42 + enemy.radius) {
      seal -= enemy.type === 'ink.notary' ? 16 : 12
      enemies.splice(i, 1)
    }
  }

  if (player.life <= 0 || seal <= 0) {
    gameOver = true
    player.life = Math.max(0, player.life)
    seal = Math.max(0, seal)
  }

  if (spawnBudget <= 0 && enemies.length === 0) {
    wave += 1
    roomIndex = Math.min(12, roomIndex + 1)
    if (wave > 6) {
      victory = true
    } else {
      spawnBudget = 7 + wave * 2
    }
  }

  updateHud()
}

function drawImageCentered(image: HTMLImageElement | null, x: number, y: number, size: number, fallbackColor: string) {
  if (image) {
    ctx.drawImage(image, x - size / 2, y - size / 2, size, size)
    return
  }
  ctx.fillStyle = fallbackColor
  ctx.beginPath()
  ctx.arc(x, y, size / 2, 0, Math.PI * 2)
  ctx.fill()
}

function drawBackground() {
  if (assets.bg) {
    ctx.drawImage(assets.bg, 0, 0, canvas.width, canvas.height)
  } else {
    ctx.fillStyle = '#100812'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  ctx.fillStyle = 'rgba(0,0,0,0.38)'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.strokeStyle = 'rgba(255,255,255,0.05)'
  for (let x = 0; x <= canvas.width; x += 64) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, canvas.height)
    ctx.stroke()
  }
  for (let y = 0; y <= canvas.height; y += 64) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(canvas.width, y)
    ctx.stroke()
  }
}

function drawShrine() {
  if (assets.shrine) {
    ctx.save()
    ctx.globalAlpha = 0.35
    ctx.drawImage(assets.shrine, shrinePos.x - 80, shrinePos.y - 80, 160, 160)
    ctx.restore()
  }
  ctx.fillStyle = heroAtShrine() ? '#ffe66d' : '#ffb703'
  ctx.beginPath()
  ctx.arc(shrinePos.x, shrinePos.y, 28, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#fff'
  ctx.font = '16px sans-serif'
  ctx.fillText('Святилище', shrinePos.x - 34, shrinePos.y - 42)
}

function drawSeal() {
  ctx.fillStyle = '#7a3cff'
  ctx.beginPath()
  ctx.arc(center.x, center.y, 42, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(center.x, center.y, 48, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 1
}

function drawEnemies() {
  enemies.forEach((enemy) => {
    const image = assets.enemy[enemy.type]
    const fallback = enemy.type === 'red.tape.deacon' ? '#ff6b6b' : enemy.type === 'ink.notary' ? '#4cc9f0' : '#e63946'
    drawImageCentered(image, enemy.pos.x, enemy.pos.y, 54, fallback)
  })
}

function drawHero() {
  const image = assets.player[player.hero]
  drawImageCentered(image, player.pos.x, player.pos.y, 74, currentHeroStats().color)

  const dx = mouse.x - player.pos.x
  const dy = mouse.y - player.pos.y
  const length = Math.hypot(dx, dy) || 1
  const nx = dx / length
  const ny = dy / length
  ctx.strokeStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(player.pos.x, player.pos.y)
  ctx.lineTo(player.pos.x + nx * currentHeroStats().attackRange * 0.35, player.pos.y + ny * currentHeroStats().attackRange * 0.35)
  ctx.stroke()
}

function drawOverlay() {
  if (!gameOver && !victory) {
    ctx.fillStyle = '#ffffff'
    ctx.font = '18px sans-serif'
    ctx.fillText(`Кімната ${roomIndex}/12 — Поріг Ланчину`, 24, 36)
    return
  }

  ctx.fillStyle = 'rgba(0,0,0,0.68)'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 50px sans-serif'
  ctx.fillText(victory ? 'ПЕРЕМОГА' : 'ПОРАЗКА', canvas.width / 2 - 155, canvas.height / 2 - 24)
  ctx.font = '22px sans-serif'
  ctx.fillText(victory ? 'Перший slice працює. Далі можна розширювати гру.' : 'Натисни R, щоб почати знову.', canvas.width / 2 - 210, canvas.height / 2 + 18)
}

function draw() {
  drawBackground()
  drawSeal()
  drawShrine()
  drawEnemies()
  drawHero()
  drawOverlay()
}

async function boot() {
  const [bg, shrine, nazar, marta, infected, deacon, notary, npc] = await Promise.all([
    loadImage(asset('assets/textures/backgrounds/threshold.png')),
    loadImage(asset('assets/textures/props/shrine.png')),
    loadImage(asset('assets/textures/heroes/nazar.png')),
    loadImage(asset('assets/textures/heroes/marta.png')),
    loadImage(asset('assets/textures/enemies/infected.clerk.png')),
    loadImage(asset('assets/textures/enemies/red.tape.deacon.png')),
    loadImage(asset('assets/textures/enemies/ink.notary.png')),
    loadImage(asset('assets/textures/npc/borystelan.png')),
  ])

  assets.bg = bg
  assets.shrine = shrine
  assets.player.nazar = nazar
  assets.player.marta = marta
  assets.enemy['infected.clerk'] = infected
  assets.enemy['red.tape.deacon'] = deacon
  assets.enemy['ink.notary'] = notary
  assets.npc = npc

  updateHud()
  requestAnimationFrame(frame)
}

function frame(now: number) {
  const dt = Math.min(0.033, (now - previous) / 1000)
  previous = now
  update(dt)
  draw()
  requestAnimationFrame(frame)
}

boot().catch((error) => {
  console.error(error)
  app.innerHTML = `<pre style="white-space:pre-wrap;color:white">${String(error)}</pre>`
})
