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
  float baseR = softDiamondDist(p);

  // 基準リング位置（外形は固定）
  float ringR = 0.50;
  float outDist = max(baseR - ringR, 0.0);

  // 外側へ流れる移流座標（-uTime * speed で波紋・炎が外へ押し出される）
  float flow1 = baseR * 5.2 - uTime * 1.35;
  float flow2 = baseR * 8.5 - uTime * 2.15;

  vec2 warpUv1 = dir * flow1 + vec2(cos(angle), sin(angle)) * 0.85;
  vec2 warpUv2 = dir * flow2 + vec2(cos(angle * 2.0), sin(angle * 2.0)) * 0.55;

  float nWarp = fbm(p * 3.4 - dir * (uTime * 0.45));
  float outwardFlame = fbm(warpUv1 + vec2(nWarp * 1.55));
  float outwardStreak = fbm(vec2(angle * 6.5 + nWarp * 1.2, flow2));

  // 外側へ流れる炎の舌（リング境界から外へ減衰）
  float radialEnvelope = smoothstep(0.24, 0.52, baseR) * exp(-outDist * 4.4);
  float frontWave = exp(-pow((outDist - (0.04 + 0.14 * outwardFlame)) * 6.2, 2.0));

  // 放射状の光条も外側へ伸びる
  float rayAngleNoise = pow(max(fbm(vec2(angle * 15.0, nWarp * 0.9)), 0.0), 2.1);
  float outwardRays = rayAngleNoise * smoothstep(0.36, 0.55, baseR) * exp(-outDist * 3.4);

  // 根元〜内側の暗い緑黒スモーク（外向きにわずかに押される）
  float darkSmoke = smoothstep(0.25, 0.72, fbm(p * 4.6 - dir * (uTime * 0.25)));

  // 配色（エメラルド緑 / ミントシアン / 淡い黄白・金）
  vec3 cEmerald = vec3(0.10, 0.80, 0.34);
  vec3 cMint    = vec3(0.22, 0.96, 0.78);
  vec3 cGold    = vec3(0.98, 0.93, 0.50);
  vec3 cShadow  = vec3(0.04, 0.09, 0.05);

  float colorMix = clamp(outwardFlame * 0.75 + outwardStreak * 0.45, 0.0, 1.0);
  vec3 col = mix(cEmerald, cMint, smoothstep(0.38, 0.88, colorMix));

  float warmWave = 0.5 + 0.5 * sin(angle - 0.65);
  float warmMask = smoothstep(0.25, 0.95, warmWave) * (0.45 + 0.55 * outwardFlame);
  col = mix(col, cGold, warmMask * 0.58);

  float body = (frontWave * 1.15 + outwardFlame * 0.95 + outwardStreak * 0.55) * radialEnvelope;
  col = mix(cShadow, col, smoothstep(0.16, 0.74, body * 1.25));

  float intensity = body * 1.25 + outwardRays * 0.65;
  vec3 finalCol = col * intensity;

  float alpha = clamp(intensity * 0.94, 0.0, 1.0);
  alpha *= smoothstep(0.23, 0.47, baseR);

  vec3 darkBgCol = finalCol + cShadow * darkSmoke * radialEnvelope * 0.30;
  float darkBgAlpha = clamp(alpha + darkSmoke * radialEnvelope * 0.20, 0.0, 1.0);

  vec3 outRgb = mix(darkBgCol, finalCol * alpha, uTransparent);
  float outAlpha = mix(darkBgAlpha, alpha, uTransparent);

  fragColor = vec4(outRgb, outAlpha);
}
