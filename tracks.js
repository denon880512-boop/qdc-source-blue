// 每款依次填写《渡口》《加州旅馆》的同目录文件名。
const models = {
  'CRAVE':    ['dukou.m4a','hotel.m4a'],
  '帝王':     ['dukou.m4a','hotel.m4a'],
  '女帝':     ['dukou.m4a','hotel.m4a'],
  'Master':   ['dukou.m4a','hotel.m4a'],
  '15 Ultra': ['dukou.m4a','hotel.m4a']
};
// 选段的起点和终点均以秒为单位。播放不会因选段而中断，开启循环才会在区间内重播。
const tracks = [
  {title:'渡口',artist:'蔡琴',duration:224.853,key:'dukou',
    cues:[['鼓点',1,10.5],['吉他',10.5,27],['人声',27,58]]},
  {title:'加州旅馆',artist:'Eagles',duration:425.784,key:'hotel',
    cues:[['吉他',0,30],['鼓点',31,48],['人声',128,157]]}
];
const sameAudio = new Set(Object.values(models).map(pair=>JSON.stringify(pair))).size===1;
const sessionLength = 5;
