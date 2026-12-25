// 每款依次填写《渡口》《加州旅馆》的同目录文件名。缺录用 null，不借用其他型号。
const models = {
  'CRAVE': ['crave-dukou.m4a','crave-hotel.m4a'],
  '帝王':  ['diwang-dukou.m4a','diwang-hotel.m4a'],
  '女帝':  ['nvdi-dukou.m4a','nvdi-hotel.m4a']
};
// 选段的起点和终点均以秒为单位。播放不会因选段而中断，开启循环才会在区间内重播。
const tracks = [
  {title:'渡口',artist:'蔡琴',duration:223,key:'dukou',
    cues:[['鼓点',1,10.5],['吉他',10.5,27],['人声',27,58]]},
  {title:'加州旅馆',artist:'Eagles',duration:419.5,key:'hotel',
    cues:[['吉他',0,30],['鼓点',31,48],['人声',128,157]]}
];
const sessionLength = 5;
