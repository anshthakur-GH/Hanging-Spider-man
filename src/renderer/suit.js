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
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;varying vec3 vRestN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;vRestN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest;varying vec3 vRestN;
      vec3 suitGlow;float suitRough;vec3 suitRim;

      float fill(float d){float w=max(fwidth(d),1e-5);return 1.-smoothstep(-w*.65,w*.65,d);}
      float band(float d,float h){return fill(abs(d)-h);}

      // Tapered 2D segment SDF (returns negative inside)
      float sdTap(vec2 p,vec2 a,vec2 b,float ra,float rb){
        vec2 pa=p-a,ba=b-a;
        float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.);
        return length(pa-ba*h)-mix(ra,rb,h);
      }
      // 2D convex-ish teardrop diamond helper
      float sdPolyBody(vec2 p,float cy,float hy,float hw,float pinch){
        vec2 q=vec2(abs(p.x),(p.y-cy)/hy);
        float t=clamp(q.y,-1.,1.);
        float w=hw*pow(max(1.-abs(t),0.),pinch);
        if(abs(q.y)>1.) return length(vec2(q.x,(abs(q.y)-1.)*hy));
        return q.x-w;
      }

      // Spider-Man mask radial + scalloped concentric web pattern in spherical coords
      float maskWeb(vec3 p){
        vec3 c=vec3(0.,1.678,-.008);
        vec3 d=normalize(p-c);
        // Aim web origin straight at the nose bridge between the eyes
        float th=atan(d.x,d.z);                          // -pi..pi around head
        float ph=asin(clamp(d.y,-.999,.999));            // -pi/2..pi/2
        vec2 o=vec2(0.,-.105);                           // web center at bridge of nose
        vec2 u=vec2(th,ph-o.y);
        float r=length(u);
        float a=atan(u.y,u.x);
        // 16 crisp radial spokes around the nose bridge (with one vertical center spoke up the forehead & down the nose)
        float nSpoke=16.;
        float ang=(a+1.5707963)*nSpoke/6.2831853;
        float af=fract(ang)-.5;
        float spokeD=abs(af)*6.2831853/nSpoke*max(r,.035);
        float spoke=band(spokeD,.0115);
        // Concentric rings curving slightly inward between spokes (classic comic/PS4 web scallop)
        float scallop=1.+.048*cos(af*6.2831853);
        float rn=r*scallop;
        float ringFreq=3.75;
        float rf=abs(fract(rn*ringFreq+.06)-.5)/ringFreq;
        float ring=band(rf,.011);
        // Soften right at the tiny pole and far back nape
        float maskFade=smoothstep(.02,.07,r);
        float nape=step(-0.18,d.y+.18*max(0.,-d.z));
        return max(spoke,ring*maskFade)*nape;
      }

      // Body webbing grid on red chest/belt/hip/gauntlet panels
      float suitWeb(vec2 uv,float sx,float sy){
        float fx=abs(fract(uv.x*sx+.5)-.5)/sx;
        float fy=uv.y*sy+.10*cos((uv.x*sx)*3.1415926*2.);
        float gfy=abs(fract(fy+.5)-.5)/sy;
        return max(band(fx,.0021),band(gfy,.0021));
      }

      // Large iconic Advanced Suit white FRONT spider emblem
      float frontSpider(vec2 p){
        vec2 s=vec2(abs(p.x),p.y);
        float d=9.;
        // Elongated diamond abdomen + narrow waist + pointed thorax head
        d=min(d,sdPolyBody(s,1.298,.076,.024,.82));
        d=min(d,sdTap(s,vec2(0.,1.352),vec2(0.,1.376),.012,.015));
        d=min(d,sdTap(s,vec2(0.,1.376),vec2(0.,1.394),.014,.003));
        // Tiny pincers/mandibles
        d=min(d,sdTap(s,vec2(.006,1.384),vec2(.015,1.404),.0045,.0012));
        // Leg 1 (inner upper): shoots up over upper pec toward collarbone/trap
        d=min(d,sdTap(s,vec2(.013,1.375),vec2(.048,1.406),.0065,.006));
        d=min(d,sdTap(s,vec2(.048,1.406),vec2(.086,1.434),.006,.0016));
        // Leg 2 (outer upper): reaches diagonally toward shoulder cap
        d=min(d,sdTap(s,vec2(.017,1.366),vec2(.066,1.392),.0065,.006));
        d=min(d,sdTap(s,vec2(.066,1.392),vec2(.136,1.404),.006,.0016));
        // Leg 3 (inner lower): dramatic PS4 long leg sweeping down ribcage
        d=min(d,sdTap(s,vec2(.02,1.352),vec2(.072,1.338),.0068,.0062));
        d=min(d,sdTap(s,vec2(.072,1.338),vec2(.086,1.258),.0062,.0042));
        d=min(d,sdTap(s,vec2(.086,1.258),vec2(.066,1.158),.0042,.0014));
        // Leg 4 (outer lower): very long sleek leg sweeping along side torso
        d=min(d,sdTap(s,vec2(.02,1.362),vec2(.094,1.352),.0068,.0062));
        d=min(d,sdTap(s,vec2(.094,1.352),vec2(.116,1.238),.0062,.0042));
        d=min(d,sdTap(s,vec2(.116,1.238),vec2(.086,1.112),.0042,.0014));
        return d;
      }

      // Iconic Advanced Suit white BACK spider emblem
      float backSpider(vec2 p){
        vec2 s=vec2(abs(p.x),p.y);
        float d=9.;
        // Bold compact rounded-diamond body
        d=min(d,sdPolyBody(s,1.305,.058,.034,.68));
        d=min(d,sdTap(s,vec2(0.,1.348),vec2(0.,1.384),.019,.009));
        // 4 bold sweeping legs up and down the shoulder blades
        d=min(d,sdTap(s,vec2(.017,1.362),vec2(.062,1.396),.008,.007));
        d=min(d,sdTap(s,vec2(.062,1.396),vec2(.098,1.436),.007,.0018));
        d=min(d,sdTap(s,vec2(.022,1.35),vec2(.088,1.368),.0082,.0068));
        d=min(d,sdTap(s,vec2(.088,1.368),vec2(.156,1.392),.0068,.0018));
        d=min(d,sdTap(s,vec2(.024,1.326),vec2(.094,1.312),.0082,.0066));
        d=min(d,sdTap(s,vec2(.094,1.312),vec2(.148,1.236),.0066,.0018));
        d=min(d,sdTap(s,vec2(.02,1.306),vec2(.068,1.278),.0078,.006));
        d=min(d,sdTap(s,vec2(.068,1.278),vec2(.092,1.192),.006,.0018));
        return d;
      }

      // Expressive PS4 Advanced Suit Spider-Man eye shape in spherical mask coords
      // Returns vec2(lensSDF, frameSDF)
      vec2 spideyEye(vec3 p){
        vec3 c=vec3(0.,1.678,-.008);
        vec3 d=normalize(p-c);
        vec2 q=vec2(abs(atan(d.x,d.z)),asin(clamp(d.y,-.999,.999)));
        // Iconic angular swept-up almond/tear shape
        vec2 inner=vec2(.135,-.145);                     // nose-bridge inner corner
        vec2 outer=vec2(.735,.265);                      // sharp swept-up outer corner
        vec2 topCtrl=vec2(.44,.215);                     // upper brow peak arch
        vec2 botCtrl=vec2(.51,-.165);                    // lower rounded cheek curve
        // Sample clean parametric lens SDF via curve-band distance approximation
        float u=clamp((q.x-inner.x)/(outer.x-inner.x),0.,1.);
        // Bezier Y bounds at parameter u
        float u1=1.-u;
        float topY=u1*u1*inner.y+2.*u1*u*topCtrl.y+u*u*outer.y;
        float botY=u1*u1*inner.y+2.*u1*u*botCtrl.y+u*u*outer.y;
        // Slight thickening outward & sharp outer wing tip
        float dxIn=max(inner.x-q.x,0.);
        float dxOut=max(q.x-outer.x,0.);
        float insideY=max(q.y-topY,botY-q.y);
        float lens=max(insideY,max(dxIn*1.15,dxOut*1.15));
        // Rounded smooth corners via corner blend
        if(q.x<inner.x) lens=length(vec2(q.x-inner.x,q.y-inner.y))-.012;
        if(q.x>outer.x) lens=length(vec2(q.x-outer.x,q.y-outer.y))-.014;
        // Thicker bold black frame along upper outer brow, thinner along lower inner rim
        float browThick=.048+.052*smoothstep(.25,.95,u)*smoothstep(-.05,.18,q.y-mix(botY,topY,.5));
        float outerWing=smoothstep(.65,1.0,u)*.032;
        float frame=lens-(browThick+outerWing);
        // Flatten far back of head so eyes only exist on front face
        if(d.z<0.15) return vec2(9.,9.);
        return vec2(lens,frame);
      }

      vec3 paintSuit(vec3 p,vec3 n){
        // Advanced Suit palette (linear RGB calibrated for ACESFilmic tone mapping)
        vec3 red=vec3(.53,.014,.020);
        vec3 redDk=vec3(.22,.005,.008);
        vec3 blue=vec3(.020,.068,.185);
        vec3 blueDk=vec3(.010,.032,.092);
        vec3 web=vec3(.016,.014,.017);
        vec3 pipe=vec3(.032,.024,.028);
        vec3 white=vec3(.88,.90,.95);
        vec3 silver=vec3(.32,.35,.40);

        suitGlow=vec3(0.);
        suitRough=.58;
        suitRim=vec3(.28,.45,.75);

        float ax=abs(p.x);
        // Micro-weave fade to prevent shimmer at small desktop sizes
        float weaveFade=clamp(1.-length(fwidth(p))*340.,0.,1.);
        float hexW=sin(p.x*520.+p.y*120.)*sin(p.y*520.-p.z*140.);
        float knitW=sin(p.x*380.+p.y*380.)*sin(p.z*380.-p.y*220.);
        vec3 texBlue=blue*(1.+.16*hexW*weaveFade);
        vec3 texRed=red*(1.+.10*knitW*weaveFade);

        // Classify limb coordinates using actual rest-pose joints
        vec3 a0=vec3(.165,1.41,0.), a1=vec3(.64,.935,.03), ab=a1-a0;
        float tArm=clamp(dot(vec3(ax,p.y,p.z)-a0,ab)/dot(ab,ab),0.,1.);
        float dArm=length(vec3(ax,p.y,p.z)-(a0+ab*tArm));
        float armS=(ax-.165)*.7071+(1.41-p.y)*.7071;      // distance along arm from shoulder
        float armV=(p.y-1.41)*.7071+(ax-.165)*.7071;      // perpendicular up/out of arm

        bool isHead=p.y>1.515&&ax<.15&&p.z>-.18;
        bool isArm=!isHead&&armS>.015&&dArm<.098&&ax>.148&&p.y>.86;

        vec3 c=texBlue;

        if(isHead){
          // Full red masked head with crisp spherical webbing
          float wb=maskWeb(p);
          c=mix(texRed,web,wb*.92);
          suitRough=mix(.54,.36,wb);
          suitRim=vec3(.78,.22,.22);
          // Subtle neck seam collar line right at base of head/neck
          float neckSeam=band(p.y-1.525,.0035);
          c=mix(c,pipe,neckSeam*.7);
          // Expressive Spider-Man Advanced Suit eyes
          vec2 e=spideyEye(p);
          float inFrame=fill(e.y);
          float inLens=fill(e.x);
          // Slight subtle cool inner lens bevel
          float lensShade=.92+.08*smoothstep(.0,-.09,e.x);
          vec3 lensCol=vec3(.96,.98,1.)*lensShade;
          vec3 frameCol=vec3(.011,.011,.013);
          c=mix(c,frameCol,inFrame);
          c=mix(c,lensCol,inLens);
          // Thin glossy highlight reflection feel via roughness + slight glow so eyes stay crisp on dark/bright apps
          suitRough=mix(suitRough,.24,inFrame);
          suitRough=mix(suitRough,.14,inLens);
          suitGlow=vec3(.90,.95,1.)*inLens*.26;
        } else if(isArm){
          // Upper arm is blue with red shoulder strap on top; lower forearm/hand is red webbed gauntlet with white back-of-hand armor!
          float topCap=armV-(.014+.018*smoothstep(0.,.14,armS));
          float shoulderRed=fill(.17-armS)*fill(-topCap);
          // Red webbed forearm gauntlet starts cleanly just below elbow
          float cuffEdge=armS-(.318+.022*smoothstep(-.05,.05,p.z));
          float isGlove=fill(cuffEdge);
          float isRed=max(shoulderRed,isGlove);
          vec2 wuv=vec2(armS,armV*.65+p.z*.85);
          float wb=suitWeb(wuv,22.,18.);
          vec3 rCol=mix(texRed,web,wb*.82);
          c=mix(texBlue,rCol,isRed);
          suitRough=mix(.60,mix(.54,.36,wb),isRed);
          suitRim=mix(vec3(.28,.45,.75),vec3(.78,.22,.22),isRed);
          // Crisp dark piping along glove cuff & shoulder cap
          float cuffPipe=band(cuffEdge,.0042);
          float capPipe=band(topCap,.0038)*step(armS,.175);
          c=mix(c,pipe,max(cuffPipe,capPipe));
          // Signature Advanced Suit WHITE forearm/back-of-hand armor boomerang panel
          float outerSide=smoothstep(.002,.018,armV+.008*p.z);
          float backHand=sdTap(vec2(armS,p.z),vec2(.395,.010),vec2(.548,.014),.004,.024);
          float knuckle=sdTap(vec2(armS,p.z),vec2(.548,.014),vec2(.595,.020),.022,.014);
          float whiteArmor=fill(min(backHand,knuckle))*outerSide*step(.36,armS)*step(armS,.615);
          float whiteEdge=band(min(backHand,knuckle),.003)*outerSide*step(.36,armS)*step(armS,.615);
          c=mix(c,pipe*.8,whiteEdge*.6);
          c=mix(c,white,whiteArmor);
          suitRough=mix(suitRough,.34,whiteArmor);
          // Compact dark silver web-shooter band on inner wrist
          float innerWrist=smoothstep(.01,-.008,armV);
          float wsBand=band(armS-.515,.014)*innerWrist;
          float wsCore=fill(length(vec2(armS-.515,p.z-.022))-.015)*innerWrist;
          c=mix(c,silver,max(wsBand*.8,wsCore));
          suitRough=mix(suitRough,.28,max(wsBand,wsCore));
        } else if(p.y>.94){
          // Torso & waist
          // Tapered front red chest panel (broad across upper chest/traps, tapering cleanly to waist belt)
          float frontW=mix(.056,.145,smoothstep(1.03,1.39,p.y));
          float frontPanel=ax-frontW;
          // Back red panel: broad across shoulder blades, tapering gently to belt
          float backW=mix(.064,.168,smoothstep(1.03,1.39,p.y));
          float backPanel=ax-backW;
          float isFront=smoothstep(-.02,.04,p.z);
          float panelD=mix(backPanel,frontPanel,isFront);
          // Upper traps/collarbone stay fully red
          float traps=p.y-(1.405-.03*ax);
          float chestRed=max(fill(panelD)*step(1.025,p.y),fill(-traps)*step(1.36,p.y));
          // Red webbed belt dipping into a clean V at front center
          float beltDip=.038*pow(max(1.-ax/.14,0.),1.3)*isFront;
          float beltBot=1.005-beltDip;
          float beltTop=1.052-beltDip*.75;
          float isBelt=fill(beltBot-p.y)*fill(p.y-beltTop);
          float isRed=max(chestRed,isBelt);
          // Crisp webbing across red torso & belt
          vec2 wuv=vec2(p.x*1.12,p.y);
          float wb=suitWeb(wuv,24.,20.);
          vec3 rCol=mix(texRed,web,wb*.82);
          c=mix(texBlue,rCol,isRed);
          suitRough=mix(.60,mix(.54,.36,wb),isRed);
          suitRim=mix(vec3(.28,.45,.75),vec3(.78,.22,.22),isRed);
          // Crisp dark piping along red-blue seams and belt top/bottom
          float seam=band(panelD,.0045)*step(1.035,p.y)*step(p.y,1.41);
          float beltPipe=max(band(p.y-beltBot,.0045),band(p.y-beltTop,.0045));
          // Subtle athletic blue oblique/rib seam lines
          float blueSeam=band(ax-mix(.088,.155,smoothstep(1.04,1.35,p.y)),.0022)*step(1.04,p.y)*step(p.y,1.34)*(1.-isRed);
          c=mix(c,blueDk,blueSeam*.7);
          c=mix(c,pipe,max(seam,beltPipe));
          // Signature LARGE WHITE SPIDER EMBLEMS on front chest & back!
          float fs=frontSpider(p.xy);
          float bs=backSpider(p.xy);
          float fMask=fill(fs)*smoothstep(.005,.045,p.z);
          float fEdge=band(fs,.0028)*smoothstep(.005,.045,p.z);
          float bMask=fill(bs)*smoothstep(-.005,-.045,p.z);
          float bEdge=band(bs,.0028)*smoothstep(-.005,-.045,p.z);
          float spEdge=max(fEdge,bEdge);
          float spMask=max(fMask,bMask);
          c=mix(c,redDk*.5,spEdge*.55);
          c=mix(c,white,spMask);
          suitRough=mix(suitRough,.32,spMask);
          suitRim=mix(suitRim,vec3(.88,.92,1.),spMask*.6);
        } else {
          // Lower body: blue pelvis & thighs, red outer hip wedges, athletic blue seams, PS4 red/white/blue boots
          // Belt dip overlap below y=0.94..1.005
          float isFront=smoothstep(-.02,.04,p.z);
          float beltDip=.038*pow(max(1.-ax/.14,0.),1.3)*isFront;
          float beltBot=1.005-beltDip;
          float beltTop=1.052-beltDip*.75;
          float inBelt=fill(beltBot-p.y)*fill(p.y-beltTop);
          // Outer hip red webbed triangle panels tapering smoothly down outer thigh
          float hipT=clamp((.99-p.y)/.30,0.,1.);
          float hipEdge=(ax-.112)-(hipT*.072)-.018*smoothstep(.02,.08,abs(p.z));
          float inHip=fill(-hipEdge)*step(.68,p.y)*step(p.y,1.015)*step(.07,ax)*step(abs(p.z),.095);
          float hipRed=max(inBelt,inHip);
          float wb=suitWeb(vec2(p.z*1.1,p.y),22.,22.);
          vec3 rCol=mix(texRed,web,wb*.82);
          c=mix(texBlue,rCol,hipRed);
          suitRough=mix(.60,mix(.54,.36,wb),hipRed);
          suitRim=mix(vec3(.28,.45,.75),vec3(.78,.22,.22),hipRed);
          // Crisp piping around belt & hip triangle
          float beltPipe=max(band(p.y-beltBot,.0045),band(p.y-beltTop,.0045))*step(.92,p.y);
          float hipPipe=band(hipEdge,.004)*step(.68,p.y)*step(p.y,1.005)*step(abs(p.z),.095);
          // Sleek athletic blue quad contour seam lines
          float legLine=band(abs(ax-.135)+.02*smoothstep(.5,.9,p.y),.0026)*step(.18,p.y)*step(p.y,.92)*smoothstep(-.01,.05,p.z);
          c=mix(c,blueDk,legLine*.65);
          c=mix(c,pipe,max(beltPipe,hipPipe));

          // PS4 Advanced Suit sneakers/boots (blue vamp top, red heel/side armor wrap, crisp white heel accent, red sole)
          if(p.y<.18){
            float bootSide=step(.018,abs(p.x-.198*sign(p.x)));
            float heelWrap=fill(p.y-(.118-.42*max(p.z-.01,0.)))*step(p.z,.095);
            float sideWrap=bootSide*fill(p.y-.095)*step(-.04,p.z)*step(p.z,.11);
            float sole=fill(p.y-.024);
            float isBootRed=max(max(heelWrap,sideWrap),sole);
            // White heel armor trim separating heel & ankle
            float whiteHeel=band(p.y-(.102-.38*max(p.z,0.)),.011)*step(p.z,.045)*step(.03,p.y);
            c=mix(texBlue,rCol,isBootRed);
            c=mix(c,pipe,band(p.y-(.118-.42*max(p.z-.01,0.)),.0035)*step(p.z,.095));
            c=mix(c,white,whiteHeel);
            suitRough=mix(suitRough,.36,whiteHeel);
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
