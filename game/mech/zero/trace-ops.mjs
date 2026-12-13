import * as hospital from './trace-archive.mjs';
import * as bridge from './trace-bridge.mjs';

export const stations=[
  {id:'tracePaper',ch:3,encounter:'H1',match:'到風見雞館前核對簽收單',title:'撕碎的簽收單',
    objective:'拼回三份交接存根，找出隼被送往何處。',create:api=>hospital.paper(api)},
  {id:'traceWard',ch:3,encounter:'H2',match:/^(備份已送達|穿過掛號櫃台)/,title:'被劃掉的名字',
    objective:'對上三本名冊中的共通欄位，查出隼的病床。',create:api=>hospital.ward(api)},
  {id:'traceTape',ch:3,encounter:'I0',match:'重播交班紀錄',title:'夜班的聲音',
    objective:'調整錄音機，讓琥珀色訊號和青色基準波形重合。',create:api=>hospital.tape(api)},
  {id:'traceCall',ch:3,encounter:'I1',match:'在護理站接聽病床呼叫',title:'北棟無聲撤離',
    objective:'把病床引到同號出口，不讓兩組擔架在走廊交錯。',create:api=>hospital.call(api)},
  {id:'traceLanes',ch:4,encounter:'J1',match:'打開護欄讓救援班撤到西梯',title:'堵死的救援車道',
    objective:'沿著車身方向拖動車輛，讓白色救護車從右側通過。',create:api=>bridge.lanes(api)},
  {id:'traceConvoy',ch:4,encounter:'J3',match:'扳開分流閘或擊破高處的干擾器',title:'獵犬掠過橋面',
    objective:'逐段變換車道，避開掃描區，沿途接走橋上的救護員。',create:api=>bridge.convoy(api)},
  {id:'traceHoist',ch:4,encounter:'J2',match:'從卸貨棚解除貨倉絞盤的煞車',title:'懸在半空的吊籃',
    objective:'控制絞盤與橫移，讓工人繞過障礙物，平穩降到出口。',create:api=>bridge.hoist(api)},
  {id:'traceSpan',ch:4,encounter:'E0',match:'前往棧橋北端，放下跨線橋',title:'失衡的跨線橋',
    objective:'分配預留配重，讓橋面兩邊都回到綠色刻度。',create:api=>bridge.span(api)}
];
