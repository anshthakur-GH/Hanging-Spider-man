// Spider-Man (Advanced Suit) painted procedurally from rest-pose coordinates so webbing, emblems, and seams stay razor sharp at any size.
import * as THREE from './three.js';

export function buildSuit() {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.06,
    sheen: 0.55,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0x90a8c8)
  });
  m.userData.awake = { value: 1 };                       // eyes squint/close when asleep
  m.onBeforeCompile = s => {
    s.uniforms.uAwake = m.userData.awake;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;varying vec3 vRestN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;vRestN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest;varying vec3 vRestN;uniform float uAwake;
      vec3 suitGlow;float suitRough;vec3 suitRim;

      float fill(float d){float w=max(fwidth(d),1e-5);return 1.-smoothstep(-w*.65,w*.65,d);}
      float band(float d,float h){return fill(abs(d)-h);}

      // Tapered 2D segment SDF (returns negative inside)
      float sdTap(vec2 p,vec2 a,vec2 b,float ra,float rb){
        vec2 pa=p-a,ba=b-a;
        float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.);
        return length(pa-ba*h)-mix(ra,rb,h);
      }
      // Elongated diamond/teardrop body SDF
      float sdPolyBody(vec2 p,float cy,float hy,float hw,float pinch){
        vec2 q=vec2(abs(p.x),(p.y-cy)/hy);
        float t=clamp(q.y,-1.,1.);
        float w=hw*pow(max(1.-abs(t),0.),pinch);
        if(abs(q.y)>1.) return length(vec2(q.x,(abs(q.y)-1.)*hy));
        return q.x-w;
      }

      // Seamless 3D spherical Spider-Man mask webbing centered on the bridge of the nose.
      // Works smoothly around the entire skull (front face, chin, crown, sides, and back) with zero seams.
      float maskWeb(vec3 p){
        vec3 c=vec3(0.,1.676,-.008);
        vec3 d=normalize(p-c);
        vec3 f=normalize(vec3(0.,-.04,1.));             // nose-bridge axis
        vec3 u=normalize(vec3(0.,1.,.04));              // up axis orthogonal to f
        float cz=clamp(dot(d,f),-1.,1.);
        float r=acos(cz);                               // true geodesic angle: 0 at nose -> pi at back
        float vx=dot(d,vec3(1.,0.,0.));
        float vy=dot(d,u);
        float a=atan(vy,vx);
        // 14 radial spokes (vertical spoke up center forehead & straight down center nose/chin)
        float nSpoke=14.;
        float ang=(a+1.5707963)*nSpoke/6.2831853;
        float af=fract(ang)-.5;
        float spokeD=abs(af)*6.2831853/nSpoke*max(sin(r),.055);
        float spoke=band(spokeD,.0082);
        // Concentric scalloped web rings wrapping front-to-back cleanly
        float scallop=1.+.042*cos(af*6.2831853);
        float ringFreq=3.35;
        float rf=abs(fract(r*scallop*ringFreq+.12)-.5)/ringFreq;
        float ring=band(rf,.0080);
        // Hide the tiny pole dot under the bridge of the nose; keep chin, cheeks, crown & back webbed!
        float poleHide=smoothstep(.04,.11,r)*smoothstep(3.04,2.85,r);
        float jawFade=smoothstep(1.525,1.565,p.y);
        return max(spoke,ring*poleHide)*jawFade;
      }

      // Crisp body webbing grid on red chest, belt, hip, and gauntlet panels
      float suitWeb(vec2 uv,float sx,float sy){
        float fx=abs(fract(uv.x*sx+.5)-.5)/sx;
        float fy=uv.y*sy+.09*cos((uv.x*sx)*6.2831853);
        float gfy=abs(fract(fy+.5)-.5)/sy;
        return max(band(fx,.00175),band(gfy,.00175));
      }

      // Large iconic Advanced Suit white FRONT spider emblem
      float frontSpider(vec2 p){
        vec2 s=vec2(abs(p.x),p.y);
        float d=9.;
        // Sleek elongated diamond abdomen + narrow waist + pointed thorax
        d=min(d,sdPolyBody(s,1.304,.068,.025,.80));
        d=min(d,sdTap(s,vec2(0.,1.352),vec2(0.,1.376),.013,.016));
        d=min(d,sdTap(s,vec2(0.,1.376),vec2(0.,1.394),.014,.003));
        d=min(d,sdTap(s,vec2(.006,1.384),vec2(.016,1.404),.0048,.0014));
        // Upper leg pair 1 (sweeping up over pecs toward collarbone)
        d=min(d,sdTap(s,vec2(.014,1.375),vec2(.050,1.408),.0075,.0065));
        d=min(d,sdTap(s,vec2(.050,1.408),vec2(.088,1.436),.0065,.0018));
        // Upper leg pair 2 (sweeping wide across pecs toward shoulders)
        d=min(d,sdTap(s,vec2(.018,1.366),vec2(.070,1.394),.0078,.0068));
        d=min(d,sdTap(s,vec2(.070,1.394),vec2(.142,1.406),.0068,.0018));
        // Lower leg pair 1 (long dramatic PS4 leg shooting down the chest panel border)
        d=min(d,sdTap(s,vec2(.020,1.352),vec2(.078,1.336),.0076,.0068));
        d=min(d,sdTap(s,vec2(.078,1.336),vec2(.092,1.252),.0068,.0046));
        d=min(d,sdTap(s,vec2(.092,1.252),vec2(.068,1.150),.0046,.0015));
        // Lower leg pair 2 (longest iconic leg hugging outer ribs over the blue fabric)
        d=min(d,sdTap(s,vec2(.022,1.362),vec2(.100,1.352),.0076,.0068));
        d=min(d,sdTap(s,vec2(.100,1.352),vec2(.124,1.236),.0068,.0046));
        d=min(d,sdTap(s,vec2(.124,1.236),vec2(.090,1.105),.0046,.0015));
        return d;
      }

      // Iconic Advanced Suit white BACK spider emblem
      float backSpider(vec2 p){
        vec2 s=vec2(abs(p.x),p.y);
        float d=9.;
        d=min(d,sdPolyBody(s,1.305,.058,.035,.68));
        d=min(d,sdTap(s,vec2(0.,1.348),vec2(0.,1.384),.019,.009));
        d=min(d,sdTap(s,vec2(.017,1.362),vec2(.062,1.396),.0085,.0072));
        d=min(d,sdTap(s,vec2(.062,1.396),vec2(.098,1.436),.0072,.0018));
        d=min(d,sdTap(s,vec2(.022,1.35),vec2(.088,1.368),.0086,.0072));
        d=min(d,sdTap(s,vec2(.088,1.368),vec2(.156,1.392),.0072,.0018));
        d=min(d,sdTap(s,vec2(.024,1.326),vec2(.094,1.312),.0086,.0070));
        d=min(d,sdTap(s,vec2(.094,1.312),vec2(.148,1.236),.0070,.0018));
        d=min(d,sdTap(s,vec2(.02,1.306),vec2(.068,1.278),.0082,.0064));
        d=min(d,sdTap(s,vec2(.068,1.278),vec2(.092,1.192),.0064,.0018));
        return d;
      }

      // Expressive PS4 Advanced Suit Spider-Man eyes in seamless spherical coords.
      // Never early-returns before fwidth() to guarantee zero white fringe artifacts!
      vec3 spideyEye(vec3 p){
        vec3 c=vec3(0.,1.676,-.008);
        vec3 d=normalize(p-c);
        vec2 q=vec2(abs(atan(d.x,max(d.z,.001))),asin(clamp(d.y,-.999,.999)));
        // Generous, expressive PS4 Advanced Suit eye proportions
        vec2 inner=vec2(.118,-.105);
        vec2 outer=vec2(.775,.310);
        vec2 topCtrl=vec2(.435,.265);
        vec2 botCtrl=vec2(.545,-.235);
        float u=clamp((q.x-inner.x)/(outer.x-inner.x),0.,1.);
        float u1=1.-u;
        float topY=u1*u1*inner.y+2.*u1*u*topCtrl.y+u*u*outer.y;
        float botY=u1*u1*inner.y+2.*u1*u*botCtrl.y+u*u*outer.y;
        float midY=mix(botY,topY,.45);
        float openT=mix(midY,topY,uAwake);
        float openB=mix(midY,botY,uAwake);
        float insideY=max(q.y-openT,openB-q.y);
        float dxIn=max(inner.x-q.x,0.);
        float dxOut=max(q.x-outer.x,0.);
        float lens=max(insideY,max(dxIn*1.12,dxOut*1.12));
        if(q.x<inner.x) lens=length(vec2(q.x-inner.x,q.y-inner.y))-.014*uAwake;
        if(q.x>outer.x) lens=length(vec2(q.x-outer.x,q.y-outer.y))-.012*uAwake;
        // Bold angular black outer frame, thickest across upper-outer brow & outer wing tip
        float browThick=.058+.064*smoothstep(.20,.92,u)*smoothstep(-.08,.16,q.y-midY);
        float outerWing=smoothstep(.62,1.0,u)*.042;
        float innerBridge=smoothstep(.16,.0,u)*.012;
        float frame=lens-(browThick+outerWing+innerBridge);
        float frontMask=smoothstep(.22,.42,d.z);
        return vec3(lens,frame,frontMask);
      }

      vec3 paintSuit(vec3 p,vec3 n){
        // Advanced Suit palette (linear RGB calibrated for ACESFilmic tone mapping)
        vec3 red=vec3(.54,.014,.019);
        vec3 redDk=vec3(.20,.005,.008);
        vec3 blue=vec3(.020,.068,.190);
        vec3 blueDk=vec3(.009,.030,.088);
        vec3 web=vec3(.015,.013,.016);
        vec3 pipe=vec3(.028,.020,.025);
        vec3 white=vec3(.90,.92,.96);
        vec3 silver=vec3(.30,.33,.38);

        suitGlow=vec3(0.);
        suitRough=.58;
        suitRim=vec3(.28,.45,.78);

        float ax=abs(p.x);
        float weaveFade=clamp(1.-length(fwidth(p))*340.,0.,1.);
        float hexW=sin(p.x*520.+p.y*120.)*sin(p.y*520.-p.z*140.);
        float knitW=sin(p.x*380.+p.y*380.)*sin(p.z*380.-p.y*220.);
        vec3 texBlue=blue*(1.+.16*hexW*weaveFade);
        vec3 texRed=red*(1.+.10*knitW*weaveFade);

        vec3 a0=vec3(.165,1.41,0.), a1=vec3(.64,.935,.03), ab=a1-a0;
        float tArm=clamp(dot(vec3(ax,p.y,p.z)-a0,ab)/dot(ab,ab),0.,1.);
        float dArm=length(vec3(ax,p.y,p.z)-(a0+ab*tArm));
        float armS=(ax-.165)*.7071+(1.41-p.y)*.7071;      // 0 at shoulder -> 0.283 elbow -> 0.530 wrist -> 0.666 fingertips
        float armV=(p.y-1.41)*.7071+(ax-.165)*.7071;      // positive on top/outer side of arm

        bool isHead=p.y>1.515&&ax<.15&&p.z>-.18;
        bool isArm=!isHead&&armS>.015&&dArm<.098&&ax>.148&&p.y>.86;

        vec3 c=texBlue;

        if(isHead){
          float wb=maskWeb(p);
          c=mix(texRed,web,wb*.88);
          suitRough=mix(.54,.36,wb);
          suitRim=vec3(.78,.22,.22);
          // Subtle neck seam piping separating head mask from upper traps
          c=mix(c,pipe,band(p.y-1.525,.0034)*.65);
          // Expressive Spider-Man eyes (continuous SDF + smooth frontMask = zero seam fringe!)
          vec3 e=spideyEye(p);
          float inFrame=fill(e.y)*e.z;
          float inLens=fill(e.x)*e.z;
          float lensShade=.93+.07*smoothstep(.0,-.09,e.x);
          vec3 lensCol=vec3(.97,.985,1.)*lensShade;
          vec3 frameCol=vec3(.011,.011,.013);
          c=mix(c,frameCol,inFrame);
          c=mix(c,lensCol,inLens);
          suitRough=mix(suitRough,.22,inFrame);
          suitRough=mix(suitRough,.14,inLens);
          suitGlow=vec3(.90,.95,1.)*inLens*.28*uAwake;
        } else if(isArm){
          // TRUE Advanced Suit arms:
          // - Upper arm / bicep / tricep: BLUE (with sleek narrow red shoulder strap flowing from traps across top edge)
          // - Forearm gauntlet & hand (armS > 0.335): RED with black webbing + WHITE armored back-of-hand/forearm panel!
          float topLine=.016+.018*smoothstep(0.,.14,armS);
          float shoulderRed=fill(armS-.125)*fill(topLine-armV);
          float cuffEdge=.330-.018*smoothstep(-.05,.05,p.z);
          float isGlove=fill(cuffEdge-armS);
          float isRed=max(shoulderRed,isGlove);
          vec2 wuv=vec2(armS,armV*.65+p.z*.85);
          float wb=suitWeb(wuv,22.,18.);
          vec3 rCol=mix(texRed,web,wb*.78);
          c=mix(texBlue,rCol,isRed);
          suitRough=mix(.60,mix(.54,.36,wb),isRed);
          suitRim=mix(vec3(.28,.45,.78),vec3(.78,.22,.22),isRed);
          // Crisp dark piping along glove cuff & shoulder cap
          float cuffPipe=band(armS-cuffEdge,.0042);
          float capPipe=band(armV-topLine,.0038)*step(armS,.128);
          c=mix(c,pipe,max(cuffPipe,capPipe));
          // Signature Advanced Suit WHITE forearm/knuckle boomerang armor panel on back of wrist/hand
          float outerSide=smoothstep(-.002,.018,armV+.012*p.z);
          float backHand=sdTap(vec2(armS,p.z),vec2(.405,.010),vec2(.552,.015),.004,.024);
          float knuckle=sdTap(vec2(armS,p.z),vec2(.552,.015),vec2(.598,.020),.022,.013);
          float whiteArmor=fill(min(backHand,knuckle))*outerSide*step(.37,armS)*step(armS,.62);
          float whiteEdge=band(min(backHand,knuckle),.0028)*outerSide*step(.37,armS)*step(armS,.62);
          c=mix(c,pipe*.8,whiteEdge*.55);
          c=mix(c,white,whiteArmor);
          suitRough=mix(suitRough,.32,whiteArmor);
          // Compact dark-silver web-shooter housing on inner wrist
          float innerWrist=smoothstep(.008,-.010,armV);
          float wsBand=band(armS-.516,.012)*innerWrist;
          float wsCore=fill(length(vec2(armS-.516,p.z-.022))-.015)*innerWrist;
          c=mix(c,silver,max(wsBand*.85,wsCore));
          suitRough=mix(suitRough,.26,max(wsBand,wsCore));
        } else if(p.y>.94){
          // Torso & waist
          float frontW=mix(.056,.145,smoothstep(1.03,1.39,p.y));
          float frontPanel=ax-frontW;
          float backW=mix(.064,.166,smoothstep(1.03,1.39,p.y));
          float backPanel=ax-backW;
          float isFront=smoothstep(-.02,.04,p.z);
          float panelD=mix(backPanel,frontPanel,isFront);
          float traps=p.y-(1.408-.03*ax);
          float chestRed=max(fill(panelD)*step(1.025,p.y),fill(-traps)*step(1.36,p.y));
          float beltDip=.038*pow(max(1.-ax/.14,0.),1.3)*isFront;
          float beltBot=1.005-beltDip;
          float beltTop=1.052-beltDip*.75;
          float isBelt=fill(beltBot-p.y)*fill(p.y-beltTop);
          float isRed=max(chestRed,isBelt);
          vec2 wuv=vec2(p.x*1.12,p.y);
          float wb=suitWeb(wuv,24.,20.);
          vec3 rCol=mix(texRed,web,wb*.78);
          c=mix(texBlue,rCol,isRed);
          suitRough=mix(.60,mix(.54,.36,wb),isRed);
          suitRim=mix(vec3(.28,.45,.78),vec3(.78,.22,.22),isRed);
          float seam=band(panelD,.0045)*step(1.035,p.y)*step(p.y,1.41);
          float beltPipe=max(band(p.y-beltBot,.0045),band(p.y-beltTop,.0045));
          float blueSeam=band(ax-mix(.088,.155,smoothstep(1.04,1.35,p.y)),.0022)*step(1.04,p.y)*step(p.y,1.34)*(1.-isRed);
          c=mix(c,blueDk,blueSeam*.7);
          c=mix(c,pipe,max(seam,beltPipe));
          // Signature large white front & back spider emblems
          float fs=frontSpider(p.xy);
          float bs=backSpider(p.xy);
          float fMask=fill(fs)*smoothstep(.005,.045,p.z);
          float fEdge=band(fs,.0026)*smoothstep(.005,.045,p.z);
          float bMask=fill(bs)*smoothstep(-.005,-.045,p.z);
          float bEdge=band(bs,.0026)*smoothstep(-.005,-.045,p.z);
          float spEdge=max(fEdge,bEdge);
          float spMask=max(fMask,bMask);
          c=mix(c,redDk*.5,spEdge*.5);
          c=mix(c,white,spMask);
          suitRough=mix(suitRough,.32,spMask);
          suitRim=mix(suitRim,vec3(.88,.92,1.),spMask*.55);
        } else {
          // Lower body: textured blue pelvis/thighs/shins + red outer hip wedges + PS4 red/white/blue sneakers
          float isFront=smoothstep(-.02,.04,p.z);
          float beltDip=.038*pow(max(1.-ax/.14,0.),1.3)*isFront;
          float beltBot=1.005-beltDip;
          float beltTop=1.052-beltDip*.75;
          float inBelt=fill(beltBot-p.y)*fill(p.y-beltTop);
          float hipT=clamp((.99-p.y)/.31,0.,1.);
          float hipEdge=(ax-.110)-(hipT*.074)-.018*smoothstep(.02,.08,abs(p.z));
          float inHip=fill(-hipEdge)*step(.67,p.y)*step(p.y,1.015)*step(.07,ax)*step(abs(p.z),.092);
          float hipRed=max(inBelt,inHip);
          float wb=suitWeb(vec2(p.z*1.1,p.y),22.,22.);
          vec3 rCol=mix(texRed,web,wb*.78);
          c=mix(texBlue,rCol,hipRed);
          suitRough=mix(.60,mix(.54,.36,wb),hipRed);
          suitRim=mix(vec3(.28,.45,.78),vec3(.78,.22,.22),hipRed);
          float beltPipe=max(band(p.y-beltBot,.0045),band(p.y-beltTop,.0045))*step(.92,p.y);
          float hipPipe=band(hipEdge,.004)*step(.67,p.y)*step(p.y,1.005)*step(abs(p.z),.092);
          float legLine=band(abs(ax-.135)+.02*smoothstep(.5,.9,p.y),.0025)*step(.18,p.y)*step(p.y,.92)*smoothstep(-.01,.05,p.z);
          c=mix(c,blueDk,legLine*.65);
          c=mix(c,pipe,max(beltPipe,hipPipe));

          if(p.y<.18){
            float sideDist=.017-abs(p.x-.198*sign(p.x));
            float heelD=p.y-(.116-.42*max(p.z-.01,0.));
            float heelWrap=fill(heelD)*smoothstep(.105,.085,p.z);
            float sideWrap=fill(sideDist)*fill(p.y-.094)*smoothstep(-.05,-.02,p.z)*smoothstep(.12,.09,p.z);
            float sole=fill(p.y-.024);
            float isBootRed=max(max(heelWrap,sideWrap),sole);
            float whiteHeel=band(p.y-(.102-.38*max(p.z,0.)),.0105)*smoothstep(.055,.025,p.z)*smoothstep(.025,.04,p.y);
            c=mix(texBlue,rCol,isBootRed);
            c=mix(c,pipe,band(heelD,.0034)*smoothstep(.105,.085,p.z));
            c=mix(c,white,whiteHeel);
            suitRough=mix(suitRough,.34,whiteHeel);
            suitRim=mix(suitRim,vec3(.78,.22,.22),isBootRed);
          }
        }
        return c;
      }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=paintSuit(vRest,normalize(vRestN));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=suitRough;')
      .replace('#include <emissivemap_fragment>', `
        float rim=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.8);
        totalEmissiveRadiance+=suitGlow+suitRim*rim*.36;`);
  };
  return m;
}
