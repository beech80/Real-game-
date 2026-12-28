h.go=(beat,x,z,yaw=0)=>{h.fast=1;h.newGame({slots:{gun:['GIANT'],coat:['FROZEN'],boots:['BOUNCING']},cap:{gun:1,coat:1,boots:1},bag:['LOUD'],lvl:2,taken:4,picks:0,little:[],vars:h.V||{sleepy:beat>7?1:0,tiny:beat>10?1:0},max:6,beat});h.play();h.S.P.x=x;h.S.P.z=z;h.S.P.fy=undefined;h.S.P.y=0;h.cam.yaw=yaw;h.S.P.yaw=yaw;h.S.safe=1};
h.cl=(p,l,f)=>{h.fix=[p,l,f]};
