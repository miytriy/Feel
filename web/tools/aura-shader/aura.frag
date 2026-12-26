#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform vec2 uRes;
uniform float uTransparent;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 6; i++) {
    v += amp * noise(p);
    p = rot * p * 2.04 + vec2(11.3, 19.7);
    amp *= 0.5;
  }
  return v;
}

// やんわりした◇寄りリング
float softDiamondDist(vec2 p) {
  vec2 q = abs(vec2(p.x * 1.04, p.y * 0.84));
  float n = 1.32;
  return pow(pow(q.x, n) + pow(q.y, n), 1.0 / n);
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0);
  p.y *= uRes.y / uRes.x;
  p.y *= 0.78;

  vec2 dir = normalize(p + vec2(1e-5));
  float angle = atan(p.y, p.x);
  float R = softDiamondDist(p);
  float t = uTime;

  float ringR = 0.50;
  float inner0 = ringR - 0.09;                 // 炎の根元(リングの少し内側から、明るい帯が始まる)
  float outDist = max(R - inner0, 0.0);

  // --- 炎の舌: 外へ向かって細長く伸びる(角度方向は細かく、半径方向はゆるく変わるノイズ)。時間とともに外へ流れる
  float rho = 2.4 + R * 1.6 - t * 0.9;
  float n1 = fbm(dir * rho);
  float n2 = fbm(dir * (rho * 1.7 + 3.0) + vec2(7.3, 1.9));
  float reach = 0.15 + 0.46 * pow(n1, 1.4) + 0.08 * n2;           // 舌の長さ(角度ごとに違う)
  float edgeN = fbm(dir * (rho * 2.0 + 5.0) + vec2(R * 9.0, 0.0));        // 舌のふちをギザギザに
  float tongue = pow(clamp(1.0 - outDist / reach * (0.75 + 0.5 * edgeN), 0.0, 1.0), 1.1);
  tongue = smoothstep(0.04, 0.55, tongue);
  float inRing = smoothstep(inner0 - 0.02, inner0 + 0.14, R); // リングの外側だけ
  tongue *= inRing * (0.25 + 0.95 * smoothstep(0.30, 0.62, n2 + 0.25 * n1));   // 舌と舌のあいだに、暗いすき間

  // --- 内側の、茶色〜オリーブの暗い帯(リングの内側のふち)。中心は透明(暗いまま)
  float band = smoothstep(inner0 - 0.22, inner0 + 0.02, R) * (1.0 - smoothstep(inner0 + 0.0, inner0 + 0.12, R));
  band *= band;
  band *= 0.45 + 0.75 * fbm(dir * (rho * 1.3 + 9.0));

  // --- 色: 内側は茶色 → リングは淡いミント緑 → 舌の先は青緑。ところどころ金色
  vec3 cBrown = vec3(0.42, 0.32, 0.14);
  vec3 cPale  = vec3(0.46, 0.80, 0.46);
  vec3 cGreen = vec3(0.30, 0.74, 0.40);
  vec3 cMint  = vec3(0.26, 0.72, 0.68);
  vec3 cGold  = vec3(0.98, 0.90, 0.52);
  float k = clamp(outDist / max(reach, 0.001), 0.0, 1.0);
  vec3 col = mix(cPale, cGreen, smoothstep(0.1, 0.7, k));
  col = mix(col, cMint, smoothstep(0.35, 0.95, k) * (0.6 + 0.4 * n2));
  float warm = smoothstep(0.2, 0.9, 0.5 + 0.5 * sin(angle - 0.4)) * (0.4 + 0.6 * n1);
  col = mix(col, cGold, warm * 0.62 * (1.0 - k * 0.6));
  col = mix(col, cBrown, (1.0 - smoothstep(0.0, 0.14, R - inner0)) * 0.35); // リングの根元は茶色っぽく

  col = mix(col, vec3(0.72, 0.92, 0.68), smoothstep(0.62, 0.95, tongue) * (0.2 + 0.4 * n2) * (1.0 - k)); // 舌の根もとの明るい部分
  float aT = tongue * 0.8;
  float aB = band * 0.22;
  // --- ごく弱い光の筋(外へ。数は少なく、細く、暗め)
  float rays = pow(max(fbm(vec2(angle * 7.0, 3.1)), 0.0), 3.0) * smoothstep(0.5, 0.62, R) * exp(-outDist * 3.0) * 0.18;

  // --- 火の粉: 小さな金色の点が、外へ漂う(まばら)
  float sp = 0.0;
  for (int L = 0; L < 2; L++) {
    float sc = 15.0 + 7.0 * float(L);
    vec2 q = (p + dir * (t * (0.05 + 0.03 * float(L)))) * sc;
    vec2 id = floor(q); vec2 f = fract(q);
    float h = hash21(id + float(L) * 7.3);
    vec2 c = vec2(fract(h * 43.7), fract(h * 91.3));
    float d = length(f - c);
    float on = step(0.935, h) * smoothstep(0.38, 0.60, R) * (1.0 - smoothstep(0.62, 0.86, R));
    sp += on * smoothstep(0.11, 0.0, d) * (0.6 + 0.4 * sin(t * 4.0 + h * 40.0));
  }
  vec3 cSpark = vec3(1.0, 0.68, 0.24);

  // 合成(プリマルチプライ)。明るさは抑えめ
  float aTot = clamp(aT + aB + rays, 0.0, 0.92);
  vec3 rgb = (col * aT + cBrown * aB * 1.0 + cMint * rays) * 0.92 + cSpark * sp * 0.9;
  float alpha = clamp(aTot + sp * 0.8, 0.0, 1.0);
  alpha *= 1.0; 
  vec3 outRgb = rgb;
  float outAlpha = alpha;
  if (uTransparent < 0.5) { outRgb = rgb + vec3(0.0); }
  fragColor = vec4(min(outRgb, vec3(outAlpha)), outAlpha);
}
