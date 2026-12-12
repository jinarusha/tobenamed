const path = require('node:path');
const buildPreview = require('../../arcade/preview.cjs');

const sizing = `
.site-header,.site-footer,.intro,.field-notes,.ambient{display:none}
body{min-height:0;height:100svh;overflow:hidden}
.layout{display:flex;justify-content:center;align-items:center;height:100svh;min-height:0;padding:0;max-width:none}
.game-shell{height:100svh;max-height:860px;min-height:0;width:min(100vw,62.5svh);max-width:520px;flex:none;margin:0;border-radius:12svh 12svh 2svh 2svh}
.home-copy{margin-top:23svh}.home-copy h2{font-size:min(10.6svh,78px)}.home-copy h2 em{font-size:min(14.2svh,103px)}
.home-actions{bottom:8svh}.game-top{top:6svh}.hud{top:16svh}
@media(max-height:570px){.home-copy .eyebrow{font-size:5px}.home-copy h2{margin:12px 0}.home-copy p{font-size:9px}.home-actions{width:calc(100% - 46px);gap:12px}.primary{min-height:39px;padding-inline:17px;font-size:11px}.micro{font-size:5px}.game-top{left:20px;right:20px}.location{font-size:7px}.location small{font-size:6px}.icon-button{width:26px;height:26px}.hud{left:22px;right:22px}.score strong{font-size:26px}.modal{padding:55px 22px 15px}.result h2{font-size:33px;margin:10px 0}.result .eyebrow{font-size:6px}.result-score{margin:7px 0}.result-score strong{font-size:31px}.result p{font-size:9px;margin-bottom:11px}.result-stats{padding:10px 0;margin-bottom:8px}.result-stats span{font-size:5px}.result-stats strong{font-size:13px}.stars{font-size:18px}.text-button{padding:11px 5px}.journey{bottom:29px;left:22px;right:22px;font-size:5px}.toast{font-size:10px}.play-hint{bottom:64px;font-size:9px}}
`;

buildPreview(path.resolve(__dirname, '..'), { aspect: '1:1', sizing });
