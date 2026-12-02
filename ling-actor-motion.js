(() => {
  'use strict';

  // Joints are registered to the 1080-wide proof of the painted Bai Ze. The
  // raised foreleg and the three planted paws have different silhouettes.
  const vertex = `
    uniform vec3 uSkull;       // angle, forward travel, vertical travel
    uniform vec4 uLegAndEars;  // near ear, far ear, shoulder, elbow
    uniform vec4 uPlume;       // sacrum, first bend, crest, hanging lock
    uniform vec2 uRuff;        // ribcage rise, loose mane

    vec2 rotateAt(vec2 p, vec2 joint, float angle) {
      vec2 v = p - joint;
      float c = cos(angle), s = sin(angle);
      return joint + vec2(c*v.x - s*v.y, s*v.x + c*v.y);
    }

    float boneBand(vec2 p, vec2 joint, vec2 end, float inside, float outside) {
      vec2 axis = end - joint;
      float t = clamp(dot(p-joint,axis) / dot(axis,axis), 0., 1.);
      return 1. - smoothstep(inside, outside, length(p-joint-t*axis));
    }

    vec2 actorPosition(vec2 p) {
      vec2 q = p;
      if (p.x < 568. || p.y > 377.) return p;

      // Move the ear relative to the skull, then move the skull from the neck.
      // The eye outlines, muzzle and horn markings travel as one rigid face.
      float nearEar = boneBand(p,vec2(653.,115.),vec2(615.,98.),9.,31.);
      float farEar = boneBand(p,vec2(716.,115.),vec2(738.,91.),7.,22.);
      q = rotateAt(q,vec2(655.,116.),uLegAndEars.x*nearEar);
      q = rotateAt(q,vec2(715.,117.),uLegAndEars.y*farEar);
      float head = (1.-smoothstep(147.,212.,p.y+.20*(p.x-687.))) *
                   (1.-smoothstep(727.,777.,p.x));
      q = rotateAt(q,vec2(684.,167.),uSkull.x*head) + head*uSkull.yz;

      float ribs = (1.-smoothstep(.27,1.,length((p-vec2(694.,204.))/vec2(99.,63.))))*(1.-head);
      float mane = 1.-smoothstep(.25,1.,length((p-vec2(735.,164.))/vec2(70.,41.)));
      q += ribs * vec2((p.x-696.)*.018*uRuff.x, -uRuff.x);
      q += mane * vec2(.50*uRuff.y, -.40*uRuff.y);

      // This foreleg is folded. The forearm unfolds at the elbow while the
      // elbow itself follows the shoulder. Its neighbours stay on the ridge.
      float upper = boneBand(p,vec2(674.,231.),vec2(629.,229.),11.,20.)*smoothstep(207.,225.,p.y);
      // Give every toe (and its antialiased fringe) the same wrist transform.
      // Weight blending belongs at the elbow, not at the edge of the paw.
      float fore = boneBand(p,vec2(629.,229.),vec2(627.,277.),19.,26.);
      fore *= 1.-smoothstep(631.,653.,p.x)*(1.-smoothstep(232.,246.,p.y));
      fore *= smoothstep(208.,224.,p.y);
      float paw = max(upper,fore);
      q = rotateAt(q,vec2(629.,230.),uLegAndEars.w*fore);
      q = rotateAt(q,vec2(674.,231.),uLegAndEars.z*paw);

      // Follow the actual blue spine of the plume. Its hanging lock turns from
      // the tuft, not from a point in the landscape. The hip stays pinned.
      if (p.x > 787.) {
        float lowerEdge = 172. + .48*(p.x-803.) + 25.*smoothstep(874.,914.,p.x)
                          + 37.*smoothstep(931.,972.,p.x);
        float plume = (1.-smoothstep(lowerEdge-20.,lowerEdge+24.,p.y)) * smoothstep(785.,837.,p.x);
        float crest = smoothstep(891.,961.,p.x);
        float mid = max(smoothstep(837.,900.,p.x),.75*(1.-smoothstep(87.,156.,p.y)));
        float lock = smoothstep(119.,238.,p.y)*smoothstep(892.,948.,p.x);
        vec2 bent = rotateAt(p,vec2(938.,129.),uPlume.w*lock);
        bent = rotateAt(bent,vec2(915.,94.),uPlume.z*crest);
        bent = rotateAt(bent,vec2(859.,166.),uPlume.y*mid);
        bent = rotateAt(bent,vec2(807.,192.),uPlume.x);
        vec2 delta = plume * (bent-p);
        // The original composition crops a few strands at the top and right.
        // Let them slide along the boundary without exposing a cut-off end.
        if (delta.x < 0.) delta.x *= 1.-smoothstep(1026.,1078.,p.x);
        if (delta.y > 0.) delta.y *= smoothstep(2.,42.,p.y);
        q += delta;
      }
      return q;
    }`;

  function ease(a,b,p) {
    const v=Math.max(0,Math.min(1,(p-a)/(b-a)));
    return v*v*(3-2*v);
  }
  function pulse(p,a,b,c,d) {
    return ease(a,b,p)*(1-ease(c,d,p));
  }
  // One deliberate sweep, a smaller overshoot, then a soft settling motion.
  // Each hinge takes up the preceding one's motion a fraction of a beat later.
  function sweep(p, delay) {
    const u=(p-delay)/(1-delay);
    return -.19*pulse(u,0,.095,.106,.235) + pulse(u,.085,.31,.34,.61)
      - .43*pulse(u,.41,.63,.655,.89) + .085*pulse(u,.72,.84,.85,1);
  }

  function bind(gl,program) {
    const uniform = name => gl.getUniformLocation(program,name);
    const skull=uniform('uSkull'), legs=uniform('uLegAndEars'), plume=uniform('uPlume');
    const ruff=uniform('uRuff'), lids=uniform('uBlink');
    return function update(t,p,kind,r) {
      const awake=ease(0,.9,t);
      // A shorter inhale, a slower release and a pause at the bottom. Only
      // the ribcage, neck, and their loose fur follow this cycle; feet stay set.
      const phase=(t+.16*Math.sin(t*.39))%4.25;
      const breath=awake*pulse(phase,0,1.42,1.53,3.95);
      const fur=awake*pulse(phase,.16,1.66,1.78,4.22);
      const greet=pulse(p,.015,.24,.29,.67), settle=pulse(p,.32,.5,.53,.80);
      let angle=-.009*breath-.025*greet, x=.62*breath+1.4*greet, y=-1.9*breath-4.2*greet+.45*settle;
      let chest=3.6*breath+2.1*greet, mane=2.2*fur+1.15*settle;
      let nearEar=0, farEar=0, shoulder=0, elbow=0, blink=0;
      let tailRoot=-.0037*breath, tailMid=-.0038*fur;
      let tailCrest=-.0026*fur, tailLock=.0026*fur;
      switch (kind) {
        case 'listen': {
          const notice=pulse(r,.04,.31,.57,.93);
          nearEar=.165*pulse(r,.018,.14,.30,.55)-.055*pulse(r,.43,.58,.61,.85);
          farEar=-.16*pulse(r,.13,.30,.49,.78);
          angle-=.045*notice; x-=1.35*notice; y-=2.15*notice;
          mane+=1.20*pulse(r,.16,.39,.59,.94);
          break;
        }
        case 'blink': {
          blink=Math.max(pulse(r,.095,.195,.225,.38),.95*pulse(r,.435,.55,.63,.85));
          y+=1.5*pulse(r,.09,.33,.48,.83);
          nearEar=-.09*pulse(r,.46,.62,.65,.88);
          break;
        }
        case 'nod': {
          const bow=pulse(r,.12,.405,.45,.79)-.20*pulse(r,0,.11,.125,.25)
                     -.12*pulse(r,.65,.82,.83,.99);
          angle+=.087*bow; x+=1.25*bow; y+=8.9*bow;
          chest-=1.8*bow; mane-=2.25*pulse(r,.20,.46,.51,.85);
          blink=.36*pulse(r,.21,.37,.46,.68);
          break;
        }
        case 'paw': {
          const gather=pulse(r,.015,.16,.18,.34);
          const reach=pulse(r,.16,.385,.445,.71);
          const tap=pulse(r,.335,.475,.49,.67);
          shoulder=-.07*gather+.19*reach-.045*pulse(r,.67,.82,.83,.99);
          elbow=-.10*gather+.34*tap+.11*reach;
          chest+=1.4*gather-.9*tap;
          angle+=.032*pulse(r,.075,.33,.46,.77);
          x-=1.8*reach; y+=1.55*tap;
          break;
        }
        case 'tail': {
          tailRoot-=.061*sweep(r,0);
          tailMid-=.039*sweep(r,.085);
          tailCrest-=.039*sweep(r,.17);
          tailLock+=.071*sweep(r,.245);
          const glance=pulse(r,.04,.25,.29,.59);
          farEar=-.074*glance; angle+=.016*glance;
          break;
        }
        case 'breath': {
          const sniff=pulse(r,.025,.145,.16,.29)+.73*pulse(r,.25,.375,.395,.53);
          const out=pulse(r,.46,.60,.68,.97);
          x+=2.7*sniff+1.7*out; y-=2.6*sniff+1.55*out;
          angle-=.024*sniff+.021*out; chest+=2.9*sniff-1.6*out;
          mane+=1.9*out; blink=.46*pulse(r,.525,.635,.68,.84);
          break;
        }
      }
      // The distant ear tips towards a sound first. The muzzle follows and
      // lingers after the ears have relaxed. Neither movement drags the ridge.
      const earTime=t%17.1;
      const listen=earTime<9 ? earTime-3.05 : (earTime-12.45)*1.28;
      const weight=kind ? 1-pulse(r,0,.14,.83,1) : 1;
      const attention=weight*pulse(listen,.20,.85,1.28,2.05);
      farEar-=weight*.17*pulse(listen,0,.28,.67,1.32);
      nearEar+=weight*(.146*pulse(listen,.12,.47,.79,1.43)-.045*pulse(listen,1.24,1.46,1.50,1.83));
      angle-=.034*attention;
      x-=1.65*attention;
      y-=2.9*attention;
      mane+=.9*attention;
      // Blinks have their own cadence, independent of breathing and listening.
      const eyeTime=t%14.9;
      const lid=Math.max(pulse(eyeTime,1.73,1.82,1.86,2.01),
        pulse(eyeTime,6.85,6.96,6.99,7.15),pulse(eyeTime,11.04,11.13,11.16,11.30),
        .84*pulse(eyeTime,11.46,11.55,11.57,11.71));
      blink=Math.max(blink,weight*lid);
      gl.uniform3f(skull,angle,x,y);
      gl.uniform4f(legs,nearEar,farEar,shoulder,elbow);
      gl.uniform2f(ruff,chest,mane);
      gl.uniform4f(plume,tailRoot,tailMid,tailCrest,tailLock);
      gl.uniform1f(lids,blink);
    };
  }

  window.LingActorMotion={vertex,bind};
})();
