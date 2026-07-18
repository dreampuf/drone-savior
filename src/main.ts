import './style.css';
import inspirationImage from '../IMG_3433.PNG';
import { RescueGame } from './game/Game';
import { countTargets, LEVELS } from './game/levels';
import type { LevelDefinition, MissionResult, Telemetry } from './game/types';
import { Radar } from './ui/Radar';
import { VirtualJoystick } from './ui/VirtualJoystick';

const app = document.querySelector<HTMLDivElement>('#app')!;

const icon = (name: 'wave' | 'storm' | 'quake' | 'sound' | 'pause' | 'expand' | 'arrow' | 'target'): string => {
  const icons = {
    wave: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 16c3.8 0 3.8-3.4 7.6-3.4s3.8 3.4 7.6 3.4 3.8-3.4 7.6-3.4c1.2 0 2.2.3 3.2.8M3 22c3.8 0 3.8-3.4 7.6-3.4s3.8 3.4 7.6 3.4 3.8-3.4 7.6-3.4c1.2 0 2.2.3 3.2.8M7 7.5h11l4 5"/></svg>',
    storm: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 11h17.5c3.6 0 3.6-5 0-5-2.1 0-3.2 1.2-3.2 2.5M4 16h23c3.3 0 3.3 4.7 0 4.7h-2M4 21h12.5c3.3 0 3.3 4.7 0 4.7-1.7 0-2.7-.8-3-1.8"/></svg>',
    quake: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 25h7l2.5-6 4 3 3-9 3.5 4 2-10 4 18M4 8h8l-2 4 5 2"/></svg>',
    sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Zm12.2.2a4 4 0 0 1 0 5.6M18.8 6.6a7.5 7.5 0 0 1 0 10.8"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>',
    expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 14 0m-5-5 5 5-5 5"/></svg>',
    target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  };
  return icons[name];
};

const levelIconName = (level: LevelDefinition): 'wave' | 'storm' | 'quake' => {
  if (level.id === 'flood') return 'wave';
  if (level.id === 'storm') return 'storm';
  return 'quake';
};

app.innerHTML = `
  <main class="experience" id="experience">
    <div class="renderer-host" id="renderer-host" aria-label="3D 无人机救援场景"></div>
    <div class="world-shade" aria-hidden="true"></div>

    <section class="landing-screen" id="landing-screen">
      <div class="landing-grid" aria-hidden="true"></div>
      <header class="site-header shell-width">
        <a class="brand" href="#" aria-label="天援首页">
          <span class="brand-mark"><i></i><i></i><i></i><i></i><b></b></span>
          <span><strong>天援</strong><small>SKY RESCUE</small></span>
        </a>
        <div class="header-meta"><span class="live-dot"></span>低空救援模拟系统 <b>V1.0</b></div>
      </header>

      <div class="hero shell-width">
        <div class="hero-copy">
          <div class="eyebrow"><span>DRONE RESCUE SIMULATION</span><i></i><em>灵感源自广西洪灾紧急救援报道</em></div>
          <h1>低空之上，<br><span>生命至上。</span></h1>
          <p class="hero-lead">在冲锋舟无法靠近、房屋存在倒塌风险的极端场景中，操控重载运载无人机低空避障，完成紧急生命转移。每一米高度、每一秒判断，都会改变最终得分。</p>
          <div class="hero-actions">
            <button class="primary-button" id="open-briefing">进入任务简报 ${icon('arrow')}</button>
            <button class="text-button" id="jump-levels">选择灾害关卡 <span>↓</span></button>
          </div>
          <div class="hero-stats">
            <div><strong>03</strong><span>灾害场景</span></div>
            <div><strong>2–5<small>M</small></strong><span>低空加分区</span></div>
            <div><strong>∞</strong><span>多端即开即玩</span></div>
          </div>
        </div>

        <div class="story-visual">
          <div class="photo-frame">
            <img src="${inspirationImage}" alt="无人机通过绳索吊运受困人员的灾害救援现场" />
            <div class="photo-scanline"></div>
            <div class="photo-corners"><i></i><i></i><i></i><i></i></div>
            <div class="photo-tag"><span class="record-dot"></span>现场影像 / RESCUE REFERENCE</div>
            <div class="photo-altitude"><span>ALT</span><strong>18.4</strong><small>M</small></div>
          </div>
          <div class="story-caption">
            <span>灵感来源</span>
            <p>据报道，飞手在冲锋舟无法靠近时启用平时吊运建筑材料的重载无人机，并严格控制高度、避开障碍完成紧急避险。</p>
          </div>
          <div class="orbit-line" aria-hidden="true"><span></span></div>
        </div>
      </div>

      <div class="level-dock shell-width" id="level-dock">
        <div class="section-label"><span>CHOOSE OPERATION</span><strong>选择行动区域</strong></div>
        <div class="level-cards">
          ${LEVELS.map((level, index) => {
            const counts = countTargets(level);
            return `
              <button class="level-card${index === 0 ? ' is-selected' : ''}" data-level="${level.id}" style="--card-accent:${level.accent};--card-rgb:${level.accentRgb}">
                <span class="level-index">0${level.order}</span>
                <span class="level-icon">${icon(levelIconName(level))}</span>
                <span class="level-main"><small>${level.code}</small><strong>${level.name}</strong><em>${level.location}</em></span>
                <span class="level-data"><b>${Math.floor(level.timeLimit / 60)}′${String(level.timeLimit % 60).padStart(2, '0')}″</b><small>${counts.human + counts.pet + counts.livestock} 个生命信号</small></span>
                <span class="level-check">${icon('arrow')}</span>
              </button>`;
          }).join('')}
        </div>
      </div>

      <footer class="landing-footer shell-width">
        <span>键盘 · 触控双摇杆 · 响应式 WebGL</span>
        <span>无人机原则上严禁载人；本作仅还原紧急救援情境，不建议模仿</span>
      </footer>
    </section>

    <section class="briefing-screen" id="briefing-screen" hidden>
      <div class="briefing-backdrop"></div>
      <div class="briefing-panel">
        <button class="close-button" id="close-briefing" aria-label="关闭任务简报">×</button>
        <div class="briefing-head">
          <div class="briefing-icon" id="briefing-icon"></div>
          <div><span id="briefing-code"></span><h2 id="briefing-title"></h2><p id="briefing-location"></p></div>
          <div class="mission-ready"><i></i>MISSION READY</div>
        </div>
        <div class="briefing-body">
          <div class="briefing-primary">
            <span class="micro-title">任务背景 / SITUATION</span>
            <p class="briefing-description" id="briefing-description"></p>
            <span class="micro-title">主要目标 / OBJECTIVE</span>
            <p class="briefing-objective" id="briefing-objective"></p>
            <div class="target-manifest" id="target-manifest"></div>
            <div class="hazard-note"><span>!</span><div><strong>飞行风险</strong><p id="briefing-hazard"></p></div></div>
          </div>
          <div class="briefing-secondary">
            <span class="micro-title">行动参数 / PARAMETERS</span>
            <dl class="parameter-grid">
              <div><dt>任务时限</dt><dd id="briefing-time"></dd></div>
              <div><dt>天气</dt><dd id="briefing-weather"></dd></div>
              <div><dt>航线点</dt><dd id="briefing-route"></dd></div>
              <div><dt>无人机</dt><dd>FC 系列运载机（模拟）</dd></div>
            </dl>
            <span class="micro-title control-title">操控方式 / CONTROLS</span>
            <div class="control-tabs">
              <div class="control-set desktop-set">
                <div class="key-layout"><span>Q</span><span>W</span><span>E</span><span>A</span><span>S</span><span>D</span></div>
                <p><b>WASD</b> 水平飞行<br><b>Q / E</b> 转向</p>
                <div class="key-column"><span>R</span><span>F</span></div>
                <p><b>R / F</b> 升降<br><b>空格</b> 绞盘</p>
              </div>
              <div class="control-set touch-set">
                <div class="mini-stick"><i></i></div><p><b>左摇杆</b><br>升降 / 转向</p>
                <div class="mini-stick"><i></i></div><p><b>右摇杆</b><br>前后 / 侧飞</p>
              </div>
            </div>
          </div>
        </div>
        <div class="briefing-footer">
          <div class="pilot-tip"><span>${icon('target')}</span><p><strong>飞手建议</strong>保持离地 2–5 米并穿过发光航点，可持续获得额外分数。</p></div>
          <button class="primary-button launch-button" id="launch-mission">启动无人机 ${icon('arrow')}</button>
        </div>
      </div>
    </section>

    <section class="hud" id="hud" hidden>
      <div class="hud-top">
        <div class="hud-brand">
          <span class="brand-mark small"><i></i><i></i><i></i><i></i><b></b></span>
          <div><strong>天援</strong><small id="hud-mission-code">FLOOD-01</small></div>
        </div>
        <div class="top-metrics">
          <div class="metric-block battery-block" id="battery-block"><span>BATTERY</span><strong><b id="battery-value">100</b><small>%</small></strong><i><em id="battery-bar"></em></i></div>
          <div class="metric-block"><span>TIME LEFT</span><strong id="time-value">03:30</strong></div>
          <div class="metric-block score-block"><span>MISSION SCORE</span><strong id="score-value">000000</strong></div>
        </div>
        <div class="hud-actions">
          <button class="icon-button" id="sound-button" aria-label="开关声音">${icon('sound')}</button>
          <button class="icon-button" id="fullscreen-button" aria-label="全屏">${icon('expand')}</button>
          <button class="icon-button" id="pause-button" aria-label="暂停">${icon('pause')}</button>
        </div>
      </div>

      <aside class="telemetry-panel glass-panel">
        <div class="panel-label"><span>FLIGHT DATA</span><i>LIVE</i></div>
        <div class="compass-box"><small>航向</small><strong><b id="heading-value">000</b>°</strong><div class="compass-scale"><span>W</span><span>N</span><span>E</span></div></div>
        <div class="telemetry-grid">
          <div><span>离地高度</span><strong><b id="altitude-value">4.2</b><small>m</small></strong></div>
          <div><span>地速</span><strong><b id="speed-value">0.0</b><small>m/s</small></strong></div>
          <div><span>风速</span><strong><b id="wind-value">2.5</b><small>km/h</small></strong></div>
          <div><span>低空时长</span><strong><b id="low-value">0</b><small>s</small></strong></div>
        </div>
        <div class="flight-mode" id="flight-mode"><i></i><span>GNSS</span><strong>定位模式</strong></div>
      </aside>

      <aside class="mission-panel glass-panel">
        <div class="panel-label"><span>MISSION STATUS</span><i id="mission-status">进行中</i></div>
        <h3 id="mission-title">洪峰孤岛</h3>
        <p id="mission-location">黔东南 · 清水河谷</p>
        <div class="objective-row"><span>生命转移</span><strong id="rescue-total">0 / 5</strong></div>
        <div class="manifest-row">
          <div><i class="human-dot"></i><span>群众</span><strong id="human-count">0/2</strong></div>
          <div><i class="pet-dot"></i><span>宠物</span><strong id="pet-count">0/2</strong></div>
          <div><i class="livestock-dot"></i><span>牲畜</span><strong id="livestock-count">0/1</strong></div>
        </div>
        <div class="objective-row route-heading"><span>巡查航线</span><strong id="route-count">0 / 5</strong></div>
        <div class="route-progress" id="route-progress"></div>
      </aside>

      <div class="radar-wrap glass-panel"><canvas id="radar-canvas" aria-label="任务雷达"></canvas><span>TACTICAL MAP</span></div>

      <div class="desktop-hint glass-panel">
        <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><b>飞行</b></span>
        <span><kbd>R</kbd><kbd>F</kbd><b>升降</b></span>
        <span><kbd>Q</kbd><kbd>E</kbd><b>转向</b></span>
        <span><kbd class="wide">SPACE</kbd><b>绞盘</b></span>
      </div>

      <div class="center-reticle" aria-hidden="true"><span></span><i></i><b></b></div>
      <div class="altitude-ribbon" aria-hidden="true"><span>10</span><span>8</span><span>6</span><strong>LOW ALT</strong><span>4</span><span>2</span><i id="altitude-marker"></i></div>

      <div class="action-prompt" id="action-prompt">
        <div class="prompt-icon"><span id="prompt-progress"></span>${icon('target')}</div>
        <div><small id="prompt-kicker">RESCUE SYSTEM</small><strong id="prompt-text">靠近生命信号</strong></div>
        <kbd>SPACE</kbd>
      </div>
      <div class="warning-banner" id="warning-banner" hidden><i>!</i><span id="warning-text"></span></div>

      <div class="mobile-controls">
        <div class="joystick-side left-side">
          <div class="joystick-labels"><span>升</span><span>降</span><i>YAW / ALT</i></div>
          <div class="joystick" id="left-joystick"><div class="joystick-axis horizontal"></div><div class="joystick-axis vertical"></div><div class="joystick-knob"><i></i></div></div>
        </div>
        <button class="hoist-button" id="hoist-button"><span class="hoist-progress"></span><i></i><strong>绞盘</strong><small>HOIST</small></button>
        <div class="joystick-side right-side">
          <div class="joystick-labels"><span>前</span><span>后</span><i>ROLL / PITCH</i></div>
          <div class="joystick" id="right-joystick"><div class="joystick-axis horizontal"></div><div class="joystick-axis vertical"></div><div class="joystick-knob"><i></i></div></div>
        </div>
      </div>

      <div class="toast-stack" id="toast-stack" aria-live="polite"></div>
    </section>

    <div class="countdown-overlay" id="countdown-overlay" hidden><span>MISSION START</span><strong id="countdown-value">3</strong><p>旋翼启动 · 定位稳定</p></div>

    <section class="pause-overlay" id="pause-overlay" hidden>
      <div class="pause-card glass-panel">
        <span class="micro-title">FLIGHT SUSPENDED</span><h2>任务暂停</h2><p>无人机已进入定点悬停。继续前可再次确认任务目标与操控方式。</p>
        <div class="pause-actions"><button class="primary-button" id="resume-button">继续飞行 ${icon('arrow')}</button><button class="secondary-button" id="restart-button">重新开始</button><button class="text-button danger" id="quit-button">退出任务</button></div>
      </div>
    </section>

    <section class="result-overlay" id="result-overlay" hidden>
      <div class="result-card">
        <div class="result-grade"><span>MISSION RANK</span><strong id="result-grade">A</strong><i></i></div>
        <div class="result-copy">
          <span class="micro-title" id="result-kicker">OPERATION COMPLETE</span><h2 id="result-title">所有生命信号已转移</h2><p id="result-summary"></p>
          <div class="result-score"><span>最终得分</span><strong id="result-score">006420</strong></div>
          <div class="score-breakdown">
            <div><span>生命救援</span><strong id="result-rescue-score">+0</strong></div>
            <div><span>航线巡查</span><strong id="result-route-score">+0</strong></div>
            <div><span>低空飞行</span><strong id="result-low-score">+0</strong></div>
            <div><span>剩余电量</span><strong id="result-battery-score">+0</strong></div>
            <div class="penalty"><span>碰撞扣分</span><strong id="result-penalty">-0</strong></div>
          </div>
          <div class="result-actions"><button class="primary-button" id="next-button">下一行动 ${icon('arrow')}</button><button class="secondary-button" id="retry-button">再次挑战</button><button class="text-button" id="result-home-button">返回关卡</button></div>
        </div>
      </div>
    </section>
  </main>
`;

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const landingScreen = byId<HTMLElement>('landing-screen');
const briefingScreen = byId<HTMLElement>('briefing-screen');
const hud = byId<HTMLElement>('hud');
const pauseOverlay = byId<HTMLElement>('pause-overlay');
const resultOverlay = byId<HTMLElement>('result-overlay');
const countdownOverlay = byId<HTMLElement>('countdown-overlay');
const rendererHost = byId<HTMLElement>('renderer-host');
const radar = new Radar(byId<HTMLCanvasElement>('radar-canvas'));
let selectedLevel = LEVELS[0]!;
let game: RescueGame | null = null;
let countingDown = false;
let launchSequence = 0;
let latestTelemetry: Telemetry | null = null;

function setText(id: string, value: string | number): void {
  byId(id).textContent = String(value);
}

function scoreText(value: number): string {
  return Math.max(0, Math.floor(value)).toString().padStart(6, '0');
}

function formatTime(seconds: number): string {
  const rounded = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(rounded / 60)).padStart(2, '0')}:${String(rounded % 60).padStart(2, '0')}`;
}

function totalRescued(data: Telemetry): number {
  return data.rescued.human + data.rescued.pet + data.rescued.livestock;
}

function totalTargets(data: Telemetry): number {
  return data.totalTargets.human + data.totalTargets.pet + data.totalTargets.livestock;
}

function selectLevel(level: LevelDefinition): void {
  selectedLevel = level;
  document.documentElement.style.setProperty('--accent', level.accent);
  document.documentElement.style.setProperty('--accent-rgb', level.accentRgb);
  document.querySelectorAll<HTMLElement>('.level-card').forEach((card) => {
    card.classList.toggle('is-selected', card.dataset.level === level.id);
  });
  updateBriefing(level);
}

function updateBriefing(level: LevelDefinition): void {
  const counts = countTargets(level);
  byId('briefing-icon').innerHTML = icon(levelIconName(level));
  setText('briefing-code', `${level.code} / OPERATION ${String(level.order).padStart(2, '0')}`);
  setText('briefing-title', level.name);
  setText('briefing-location', level.location);
  setText('briefing-description', level.description);
  setText('briefing-objective', level.objective);
  setText('briefing-hazard', level.hazard);
  setText('briefing-time', formatTime(level.timeLimit));
  setText('briefing-weather', level.weather);
  setText('briefing-route', `${level.route.length} 个航点`);
  byId('target-manifest').innerHTML = `
    <div><i class="human-dot"></i><span>受困群众</span><strong>${counts.human}</strong></div>
    <div><i class="pet-dot"></i><span>宠物</span><strong>${counts.pet}</strong></div>
    <div><i class="livestock-dot"></i><span>牲畜</span><strong>${counts.livestock}</strong></div>`;
}

function openBriefing(): void {
  updateBriefing(selectedLevel);
  briefingScreen.hidden = false;
  requestAnimationFrame(() => briefingScreen.classList.add('is-visible'));
}

function closeBriefing(): void {
  briefingScreen.classList.remove('is-visible');
  window.setTimeout(() => {
    briefingScreen.hidden = true;
  }, 260);
}

function showToast(message: string, tone: 'good' | 'warn' | 'info' = 'info'): void {
  const stack = byId('toast-stack');
  const toast = document.createElement('div');
  toast.className = `toast ${tone}`;
  const marker = document.createElement('i');
  const text = document.createElement('span');
  text.textContent = message;
  toast.append(marker, text);
  stack.append(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  window.setTimeout(() => {
    toast.classList.remove('show');
    window.setTimeout(() => toast.remove(), 300);
  }, 2800);
}

function ensureGame(): RescueGame {
  game ??= new RescueGame(rendererHost, {
    onTelemetry: updateHud,
    onToast: showToast,
    onMissionEnd: showResult,
  });
  return game;
}

function updateHud(data: Telemetry): void {
  latestTelemetry = data;
  rendererHost.dataset.dronePosition = [data.dronePosition.x, data.dronePosition.y, data.dronePosition.z]
    .map((value) => value.toFixed(2))
    .join(',');
  rendererHost.dataset.carrying = data.carrying ?? 'none';
  rendererHost.dataset.windSpeed = data.windSpeed.toFixed(1);
  rendererHost.dataset.rescueProgress = data.rescueProgress.toFixed(2);
  setText('hud-mission-code', data.level.code);
  setText('battery-value', Math.ceil(data.battery));
  setText('time-value', formatTime(data.timeRemaining));
  setText('score-value', scoreText(data.score));
  setText('heading-value', String(Math.round(data.heading)).padStart(3, '0'));
  setText('altitude-value', data.altitude.toFixed(1));
  setText('speed-value', data.speed.toFixed(1));
  setText('wind-value', data.windSpeed.toFixed(1));
  setText('low-value', Math.floor(data.lowAltitudeSeconds));
  setText('mission-title', data.level.name);
  setText('mission-location', data.level.location);
  setText('rescue-total', `${totalRescued(data)} / ${totalTargets(data)}`);
  setText('human-count', `${data.rescued.human}/${data.totalTargets.human}`);
  setText('pet-count', `${data.rescued.pet}/${data.totalTargets.pet}`);
  setText('livestock-count', `${data.rescued.livestock}/${data.totalTargets.livestock}`);
  setText('route-count', `${data.routeIndex} / ${data.routeTotal}`);
  setText('prompt-text', data.prompt);
  setText('mission-status', data.carrying ? '吊运中' : '进行中');
  byId('battery-bar').style.width = `${clamp(data.battery, 0, 100)}%`;
  byId('battery-block').classList.toggle('is-critical', data.battery <= 20);
  byId('prompt-progress').style.setProperty('--progress', `${data.rescueProgress * 360}deg`);
  byId('hoist-button').style.setProperty('--progress', `${data.rescueProgress * 360}deg`);
  byId('action-prompt').classList.toggle('is-actionable', Boolean(data.nearbyLabel) || (Boolean(data.carrying) && data.prompt.includes('按住')));
  byId('altitude-marker').style.transform = `translateY(${clamp((data.altitude - 2) / 8, 0, 1) * -92}px)`;

  const routeProgress = byId('route-progress');
  if (routeProgress.children.length !== data.routeTotal) {
    routeProgress.innerHTML = Array.from({ length: data.routeTotal }, (_, index) => `<i data-index="${index}"></i>`).join('');
  }
  Array.from(routeProgress.children).forEach((node, index) => {
    node.classList.toggle('is-done', index < data.routeIndex);
    node.classList.toggle('is-current', index === data.routeIndex);
  });

  const mode = byId('flight-mode');
  mode.classList.toggle('is-low', data.altitude <= 5.2);
  mode.classList.toggle('is-carrying', Boolean(data.carrying));
  mode.querySelector('span')!.textContent = data.carrying ? 'LOAD' : data.altitude <= 5.2 ? '+4 / S' : 'GNSS';
  mode.querySelector('strong')!.textContent = data.carrying ? '吊运模式' : data.altitude <= 5.2 ? '低空加分' : '定位模式';

  const warning = byId('warning-banner');
  warning.hidden = !data.warning;
  if (data.warning) setText('warning-text', data.warning);
  pauseOverlay.hidden = data.phase !== 'paused' || countingDown;
  radar.draw(data);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

const delay = (milliseconds: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

async function launchMission(level = selectedLevel): Promise<void> {
  selectedLevel = level;
  const sequence = ++launchSequence;
  closeBriefing();
  landingScreen.hidden = true;
  resultOverlay.hidden = true;
  pauseOverlay.hidden = true;
  hud.hidden = false;
  const activeGame = ensureGame();
  await activeGame.start(level);
  if (sequence !== launchSequence) return;
  activeGame.togglePause();
  countingDown = true;
  countdownOverlay.hidden = false;
  const countdownValue = byId('countdown-value');
  for (const value of ['3', '2', '1']) {
    if (sequence !== launchSequence) return;
    countdownValue.textContent = value;
    countdownValue.classList.remove('pulse');
    void countdownValue.offsetWidth;
    countdownValue.classList.add('pulse');
    await delay(620);
  }
  if (sequence !== launchSequence) return;
  countdownValue.textContent = '行动';
  countdownValue.classList.remove('pulse');
  void countdownValue.offsetWidth;
  countdownValue.classList.add('pulse');
  await delay(520);
  if (sequence !== launchSequence) return;
  countdownOverlay.hidden = true;
  countingDown = false;
  activeGame.togglePause();
}

function showLanding(): void {
  launchSequence += 1;
  countingDown = false;
  game?.destroy();
  game = null;
  latestTelemetry = null;
  countdownOverlay.hidden = true;
  resultOverlay.hidden = true;
  pauseOverlay.hidden = true;
  hud.hidden = true;
  landingScreen.hidden = false;
  landingScreen.classList.add('returning');
  window.setTimeout(() => landingScreen.classList.remove('returning'), 450);
}

function showResult(result: MissionResult): void {
  resultOverlay.hidden = false;
  setText('result-grade', result.grade);
  setText('result-kicker', result.success ? 'OPERATION COMPLETE' : 'OPERATION INTERRUPTED');
  setText('result-title', result.success ? '所有生命信号已安全转移' : result.battery <= 0 ? '无人机电量耗尽' : '救援窗口已经关闭');
  const rescuedTotal = result.rescued.human + result.rescued.pet + result.rescued.livestock;
  const targetTotal = result.totalTargets.human + result.totalTargets.pet + result.totalTargets.livestock;
  setText('result-summary', `本次行动转移 ${rescuedTotal}/${targetTotal} 个生命信号，完成 ${result.routeCompleted}/${result.routeTotal} 个航点，低空飞行 ${Math.floor(result.lowAltitudeSeconds)} 秒，剩余电量 ${Math.ceil(result.battery)}%。`);
  setText('result-score', scoreText(result.score));
  setText('result-rescue-score', `+${result.breakdown.rescue}`);
  setText('result-route-score', `+${result.breakdown.route}`);
  setText('result-low-score', `+${result.breakdown.lowAltitude}`);
  setText('result-battery-score', `+${result.breakdown.battery}`);
  setText('result-penalty', String(result.breakdown.penalties));
  const next = LEVELS[result.level.order];
  byId<HTMLButtonElement>('next-button').hidden = !result.success;
  byId('next-button').innerHTML = next ? `下一行动 ${icon('arrow')}` : `完成全部行动 ${icon('arrow')}`;
}

document.querySelectorAll<HTMLButtonElement>('.level-card').forEach((card) => {
  card.addEventListener('click', () => {
    const level = LEVELS.find((item) => item.id === card.dataset.level);
    if (level) selectLevel(level);
  });
});

byId('open-briefing').addEventListener('click', openBriefing);
byId('jump-levels').addEventListener('click', () => byId('level-dock').scrollIntoView({ behavior: 'smooth', block: 'end' }));
byId('close-briefing').addEventListener('click', closeBriefing);
byId('launch-mission').addEventListener('click', () => void launchMission());
briefingScreen.addEventListener('click', (event) => {
  if (event.target === briefingScreen) closeBriefing();
});

byId('pause-button').addEventListener('click', () => game?.togglePause());
byId('resume-button').addEventListener('click', () => game?.togglePause());
byId('restart-button').addEventListener('click', () => void launchMission(selectedLevel));
byId('quit-button').addEventListener('click', showLanding);
byId('retry-button').addEventListener('click', () => void launchMission(selectedLevel));
byId('result-home-button').addEventListener('click', showLanding);
byId('next-button').addEventListener('click', () => {
  const next = LEVELS[selectedLevel.order];
  if (!next) {
    showLanding();
    return;
  }
  game?.destroy();
  game = null;
  latestTelemetry = null;
  selectLevel(next);
  resultOverlay.hidden = true;
  hud.hidden = true;
  landingScreen.hidden = false;
  openBriefing();
});

byId('sound-button').addEventListener('click', () => {
  if (!game) return;
  game.setMuted(!game.isMuted());
  byId('sound-button').classList.toggle('is-muted', game.isMuted());
});

byId('fullscreen-button').addEventListener('click', () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.();
});

new VirtualJoystick(byId('left-joystick'), (x, y) => game?.setStick('left', x, y));
new VirtualJoystick(byId('right-joystick'), (x, y) => game?.setStick('right', x, y));

const hoistButton = byId<HTMLButtonElement>('hoist-button');
const setHoist = (active: boolean): void => {
  hoistButton.classList.toggle('is-active', active);
  game?.setHoist(active);
};
hoistButton.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  hoistButton.setPointerCapture(event.pointerId);
  setHoist(true);
  if ('vibrate' in navigator) navigator.vibrate(9);
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((eventName) => {
  hoistButton.addEventListener(eventName, () => setHoist(false));
});

window.addEventListener('contextmenu', (event) => {
  if (!hud.hidden) event.preventDefault();
});

window.addEventListener('beforeunload', () => game?.destroy());

selectLevel(selectedLevel);
if (latestTelemetry) radar.draw(latestTelemetry);
