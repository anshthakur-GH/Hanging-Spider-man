// The suit is painted in the shader from the hero's rest-pose position, so seams stay crisp at any size.
import * as THREE from './three.js';

export function buildSuit() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.04, sheen: 0.5, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xd98a4a) });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;varying vec3 vRestN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;vRestN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest;varying vec3 vRestN;
      float fill(float d){float w=max(fwidth(d),1e-5);return 1.-smoothstep(-w*.6,w*.6,d);}
      float band(float d,float h){return fill(abs(d)-h);}
      vec3 suitGlow;float suitRough;
      vec3 paintSuit(vec3 p,vec3 n){
        vec3 coal=vec3(.026,.025,.027),teal=vec3(.5,.095,.006),deep=vec3(.075,.062,.058),amber=vec3(.88,.62,.3); // black, burnt orange, graphite, pale gold
        suitGlow=vec3(0.);suitRough=.62;
        float ax=abs(p.x),back=smoothstep(.02,-.04,p.z);
        vec3 c=coal;
        bool head=p.y>1.545&&ax<.22, torso=!head&&ax<.2&&p.y>.86;
        float arm=(ax-.165)*.707+(1.41-p.y)*.707;   // distance down the arm
        bool isArm=!torso&&!head&&p.y>.9&&ax>.17;
        if(torso){
          float yoke=(1.335-.42*ax)-p.y+.05*back;    // shoulder yoke
          float side=.062+.17*max(p.y-1.02,0.)-ax;   // tapered centre panel
          c=mix(c,deep,fill(-side)*.0+fill(side*-1.)*.55);
          c=mix(c,teal,fill(yoke));
          c=mix(c,amber,band(yoke,.0065));
          float sash=p.y-(1.005+.06*p.x);
          c=mix(c,coal*.5,band(sash,.031));c=mix(c,teal,band(sash,.024));c=mix(c,amber,band(ax,.026)*band(sash,.019));
          c=mix(c,amber*.35,band(sash-.008*sin(p.x*70.),.0025));
          // Woven rope down the spine: two strands passing over and under each other
          if(p.z<0.){
            float on=step(1.045,p.y)*step(p.y,1.45),f=p.y*46.;
            float s1=p.x-.021*sin(f),s2=p.x+.021*sin(f),over=step(0.,cos(f));
            float r1=band(s1,.0095),r2=band(s2,.0095),e1=band(s1,.0145),e2=band(s2,.0145);
            vec3 rope=amber*(.72+.28*sin(p.y*330.+p.x*260.));
            vec3 a=mix(mix(mix(c,coal*.4,e1),rope,r1),coal*.4,e2);a=mix(a,rope,r2);
            vec3 b=mix(mix(mix(c,coal*.4,e2),rope,r2),coal*.4,e1);b=mix(b,rope,r1);
            c=mix(c,mix(a,b,over),on);
          }
        }else if(head){
          vec3 q=vec3(p.x/.088,(p.y-1.655)/.112,1.);
          float open=length(q.xy)-1.;
          float isFace=step(0.02,p.z)*fill(open*.08);
          c=mix(teal,deep,smoothstep(1.62,1.55,p.y));
          c=mix(c,deep*.7,band(p.x,.004)*step(p.z,.06));
          if(p.z>.02){c=mix(c,amber,band(open*.088-.005,.0055));}
          vec3 mask=coal*1.15;
          float visor=(p.y-1.688)-ax*.24;                // shallow chevron, tapering outward
          float v=band(visor,.0175-ax*.11)*fill(ax-.078);
          mask=mix(mask,coal*.25,band(visor,.026-ax*.11)*fill(ax-.086));
          mask=mix(mask,vec3(.95,.68,.32),v);
          suitGlow=vec3(1.,.62,.24)*v*isFace*.45;
          suitRough=mix(.62,.28,isFace);
          c=mix(c,mask,isFace);
        }else if(isArm){
          c=mix(c,teal,fill(arm-.05));
          c=mix(c,amber,band(arm-.05,.006));
          float g=arm-.335;                           // gauntlet
          c=mix(c,teal,fill(-g)*fill(arm-.525));
          c=mix(c,amber,band(g,.0075));
          c=mix(c,amber*.8,fill(abs(arm-.485)-.03)*fill(abs(fract(arm*52.)-.5)-.3));
          c=mix(c,coal*1.3,fill(.525-arm));
        }else{
          float boot=p.y-(.37+.05*smoothstep(-.04,.06,p.z));
          float outer=step(.45,n.x*sign(p.x))*step(.44,p.y);
          c=mix(c,deep*1.3,band(p.z,.02)*outer);c=mix(c,amber*.8,band(abs(p.z)-.02,.003)*outer);
          c=mix(c,teal,fill(boot));
          c=mix(c,amber,band(boot,.0085));
          c=mix(c,amber*.8,fill(abs(p.y-.145)-.032)*fill(abs(fract(p.y*50.)-.5)-.3));
          c=mix(c,coal,fill(p.y-.026));
        }
        // Fine fabric weave, faded out before it can shimmer
        float w=length(fwidth(p))*420.;
        c*=1.+.16*sin(p.x*420.+p.y*90.)*sin(p.y*420.+p.z*90.)*clamp(1.-w*.6,0.,1.);
        return c;
      }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=paintSuit(vRest,normalize(vRestN));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=suitRough;')
      .replace('#include <emissivemap_fragment>', `
        float rim=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),3.);
        totalEmissiveRadiance+=suitGlow+vec3(.5,.36,.24)*rim*.5;`);
  };
  return m;
}
