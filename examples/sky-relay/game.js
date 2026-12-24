import * as T from 'three'
import { prepare19 } from './src/assets19.js'
import { createHero } from './src/hero.js'
import { course } from './course.js'

const { gates, radius, speed, suit } = course
const finish = gates.at(-1)[2]
const horizontal = Math.max(...gates.map(g => Math.abs(g[0]))) + radius + 1
const vertical = Math.max(...gates.map(g => Math.abs(g[1]))) + radius + 1
const { clamp, damp, lerp } = T.MathUtils
const $ = id => document.getElementById(id)
const canvas = document.querySelector('canvas')
const ui = document.body.dataset

async function start() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.16
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(54, 1, .06, 1100)
  function resize() {
    renderer.setPixelRatio(Math.min(1.75, devicePixelRatio))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)

  // AEGIS loads the compressed Blender meshes once, before creating the rig.
  const [sky] = await Promise.all([
    new T.TextureLoader().loadAsync($('sky').textContent.trim()),
    prepare19()
  ])
  sky.mapping = T.EquirectangularReflectionMapping
  sky.colorSpace = T.SRGBColorSpace
  scene.environment = sky
  scene.environmentIntensity = .95
  const sun = new T.DirectionalLight(0xffcc98, 5)
  const rim = new T.DirectionalLight(0x9fe5ff, 3.1)
  sun.position.set(1, .6, -2)
  rim.position.set(-1, .9, 1)
  scene.add(sun, rim, new T.HemisphereLight(0xffede1, 0x9fcfff, 1.3))
  const hero = createHero(scene)
  const sunset = makeHarbor(scene)
  const rings = makeGates(scene)
  $('total').textContent = gates.length

  let x, y, vx, vy, distance, passed, score, feedbackTime
  let time = 0, last = performance.now(), flight = 0
  const keys = new Set()
  let drag = null
  function reset(next) {
    x = y = vx = vy = distance = passed = score = feedbackTime = flight = 0
    keys.clear()
    drag = null
    ui.state = next
    ui.x = ui.y = $('score').textContent = $('passed').textContent = '0'
    $('feedback').textContent = ''
    $('bar').style.transform = 'scaleX(0)'
    $('kicker').textContent = 'Sunset harbor'
    $('mission').textContent = 'Fly through the glowing gates.'
    $('launch').hidden = next === 'flying'
    $('launch').firstElementChild.textContent = 'Launch'
    for (const ring of rings) ring.visible = true
  }
  function launch() {
    if (ui.state !== 'flying') reset('flying')
  }
  $('launch').onclick = launch
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.code === 'Space' && event.target instanceof HTMLAnchorElement) return
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault()
    if (event.repeat) return
    if (event.code === 'Space') launch()
    if (event.code === 'KeyR') reset('ready')
    keys.add(event.code)
  })
  window.addEventListener('keyup', e => keys.delete(e.code))
  window.addEventListener('blur', () => { keys.clear(); drag = null })
  canvas.onpointerdown = e => {
    if (ui.state !== 'flying' || drag) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
  }
  canvas.onpointermove = e => {
    if (e.pointerId !== drag?.id) return
    drag.dx = (e.clientX - drag.x) / 55
    drag.dy = (drag.y - e.clientY) / 55
  }
  canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId) drag = null }
  const axis = (key, arrow) => Number(keys.has('Key' + key) || keys.has('Arrow' + arrow))

  function fly(dt) {
    const right = drag?.dx ?? axis('D', 'Right') - axis('A', 'Left')
    const up = drag?.dy ?? axis('W', 'Up') - axis('S', 'Down')
    const gain = 14 / Math.max(1, Math.hypot(right, up))
    const oldX = x, oldY = y, before = distance
    vx = damp(vx, right * gain, 11, dt)
    vy = damp(vy, up * gain, 11, dt)
    x = clamp(x + vx * dt, -horizontal, horizontal)
    y = clamp(y + vy * dt, -vertical, vertical)
    ui.x = x.toFixed(2)
    ui.y = y.toFixed(2)
    distance += speed * dt
    $('bar').style.transform = 'scaleX(' + Math.min(1, distance / finish) + ')'

    // Score at the crossing plane, even if a frame skips past the ring.
    while (passed < gates.length && distance >= gates[passed][2]) {
      const [gx, gy, at] = gates[passed]
      const t = (at - before) / (distance - before)
      const hit = Math.hypot(lerp(oldX, x, t) - gx, lerp(oldY, y, t) - gy) <= radius
      if (hit) score++
      $('score').textContent = score
      $('passed').textContent = ++passed
      $('feedback').textContent = hit ? '+1 gate' : 'Missed'
      $('feedback').style.color = hit ? 'var(--ice)' : '#ffd19e'
      feedbackTime = .65
    }
    if (passed === gates.length) {
      ui.state = 'finished'
      $('kicker').textContent = score === passed ? 'Perfect run' : 'Course complete'
      $('mission').textContent = score + ' of ' + passed + ' gates cleared'
      $('launch').firstElementChild.textContent = 'Fly again'
      $('launch').hidden = false
    }
  }

  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, .08)
    last = now
    time += dt
    if (ui.state === 'flying') fly(dt)
    feedbackTime -= dt
    $('feedback').style.opacity = clamp(feedbackTime * 5, 0, 1)
    flight = damp(flight, Number(ui.state === 'flying'), 5, dt)
    const portrait = camera.aspect < .8
    const bob = .08 * Math.sin(time * 2.4) * (1 - flight)
    hero.root.position.set(x, y - 1.05 + bob, -distance)
    hero.root.rotation.y = -vx * .016 * flight
    hero.update(dt, {
      time, suit, fly: 1, grounded: false, speed: speed * flight,
      pitch: vy * .017 * flight, bank: -vx * .041 * flight,
      strafe: vx * .06 * flight, boost: .4 * flight
    })
    camera.position.set(
      x + lerp(portrait ? -.1 : -.85, 0, flight),
      y + lerp(portrait ? -.45 : .3, 1.05, flight),
      -distance + lerp(portrait ? 4.7 : 3.7, 3.4, flight)
    )
    camera.rotation.set(-.07, lerp(portrait ? 0 : .107, 0, flight), 0, 'YXZ')
    sunset.position.copy(camera.position)
    sunset.material.uniforms.clock.value = time
    rings.forEach((ring, i) => {
      ring.visible = i >= passed
      ring.rotation.z = time * .24
      ring.children[1].visible = i === passed
    })
    renderer.render(scene, camera)
    requestAnimationFrame(frame)
  }
  reset('ready')
  frame(performance.now())
}

function makeGates(scene) {
  const { Mesh, MeshBasicMaterial, TorusGeometry } = T
  const rim = new TorusGeometry(radius, .16, 8, 96)
  const arc = new TorusGeometry(radius + .47, .12, 8, 24, 1.18)
  const gold = new MeshBasicMaterial({ color: 0xffcd6b, toneMapped: false })
  const ice = new MeshBasicMaterial({ color: 0x79fff5, toneMapped: false })
  const halo = new T.RingGeometry(radius * .78, radius * 1.24, 96)
  const glow = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      varying float range;
      void main() {
        range = length(position.xy) / ${Number(radius).toFixed(4)};
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying float range;
      void main() {
        gl_FragColor = vec4(.04,.76,1.,.72 * exp(-16. * abs(range - 1.)));
      }`
  })
  return gates.map(([x, y, at]) => {
    const ring = new T.Group()
    const active = new T.Group()
    ring.position.set(x, y, -at)
    ring.add(new Mesh(rim, ice), active)
    active.add(new Mesh(halo, glow))
    for (let i = 0; i < 4; i++) {
      const stripe = new Mesh(arc, gold)
      stripe.rotation.z = i * Math.PI / 2
      active.add(stripe)
    }
    scene.add(ring)
    return ring
  })
}

// A single sky sphere supplies both the sunset and a rippled reflection.
// Leave a clear channel around the course, including room for missed gates.
function makeHarbor(scene) {
  const sea = -vertical - 18
  const sky = new T.Mesh(new T.SphereGeometry(990, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { clock: { value: 0 }, sea: { value: sea } },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform float clock, sea;
      void main() {
        vec3 d = normalize(ray);
        float h = abs(d.y);
        vec3 sun = normalize(vec3(-.045,.108,-1.));
        float r = length(vec3(d.x,h,d.z) - sun);
        vec3 sky = mix(vec3(1.,.51,.35), vec3(.27,.31,.59), smoothstep(.01,.29,h));
        sky = mix(sky, vec3(.055,.105,.27), smoothstep(.24,.74,h));
        sky += vec3(.55,.36,.15) * exp(-4. * r);
        sky += vec3(.27,.42,.49) * (1. - smoothstep(.048,.05,r));
        if (d.y < 0.) {
          vec2 pos = (cameraPosition.xz + d.xz * (sea - cameraPosition.y) / d.y);
          float drift = pos.x * .8 + sin(pos.y * 1.8 + clock);
          float wave = sin(pos.y * 2.4 - clock + sin(drift)) * .45
                     + sin(pos.y * 5.5 + clock + drift * .55) * .28;
          sky = mix(sky,vec3(.025,.16,.29),smoothstep(.0,.11,h) * (.76 + .13 * wave));
          sky += vec3(.85,.35,.19) * smoothstep(.47,.67,wave) * exp(-14. * abs(d.x - sun.x)) * smoothstep(.01,.08,h);
        }
        gl_FragColor = vec4(sky, 1.);
      }`
  }))
  sky.renderOrder = -1
  scene.add(sky)

  // Batch all the buildings together. For each floor, a small grid in the
  // material picks a mix of lit windows and dark glass.
  let seed = 41
  function random() {
    seed = seed * 16807 % 2147483647
    return seed / 2147483647
  }
  const blocks = []
  function box(x, z, y, width, height, depth) {
    const matrix = new T.Matrix4().makeScale(width, height, depth)
    blocks.push(matrix.setPosition(x, y + height / 2, z))
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 7; row++) {
      const quay = horizontal + 17 + row * 28
      for (let z = 24; z > -finish - 390; z -= 29) {
        const x = side * (quay + random() * 5)
        const height = 11 + row * 4 + random() ** 2 * (42 + row * 17)
        const width = 12 + random() * 13, depth = 14 + random() * 12
        box(x, z, sea, width, height, depth)
        box(x, z, sea + height, width * .7, height * .11, depth * .71)
        if (height > 57) box(x, z, sea + height * 1.11, .38, 13, .38)
      }
    }
  }
  scene.fog = new T.FogExp2(0xff9f85, .0038)
  const windows = new T.ShaderMaterial({
    vertexShader: `
      varying vec3 world, face;
      void main() {
        face = normal;
        world = (instanceMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world, face;
      void main() {
        vec2 uv = vec2(abs(face.x) > .5 ? world.z : world.x, world.y) / vec2(2.5,3.8);
        vec2 slot = fract(uv);
        float lit = fract(sin(dot(floor(uv), vec2(41.3,25.9))) * 4213.7);
        vec3 wall = mix(vec3(.07,.14,.24), vec3(.23,.24,.38), abs(face.z));
        wall += vec3(.24,.13,.08) * max(0., face.x);
        bool windowPane = slot.x > .15 && slot.y > .48;
        if (windowPane && lit > .84) wall = mix(vec3(.4,.8,.93),vec3(1.,.69,.4), step(.89,lit));
        if (face.y > .5) wall = vec3(.47,.35,.46);
        float haze = 1. - exp(-.0052 * distance(cameraPosition,world));
        gl_FragColor = vec4(mix(wall, vec3(1.,.59,.48), haze), 1.);
      }`
  })
  const city = new T.InstancedMesh(new T.BoxGeometry(), windows, blocks.length)
  blocks.forEach((matrix, i) => city.setMatrixAt(i, matrix))
  scene.add(city)
  return sky
}

start().catch(error => {
  $('kicker').textContent = 'Could not load the course. Check WebGL 2 and the console.'
  console.error(error)
})
