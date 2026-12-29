'use strict'
module.exports=function player(wx){
  let ready=false,track=null,bgm,hidden=false
  const effects={}
  function pause(){
    if(bgm)bgm.pause()
    for(const key of Object.keys(effects))effects[key].stop()
  }
  function play(){
    if(!ready||!track||hidden||!wx.createInnerAudioContext)return
    if(!bgm){
      bgm=wx.createInnerAudioContext()
      bgm.loop=true;bgm.volume=.36
      bgm.src='sound/assets/audio/'+track+'.mp3'
    }
    bgm.play()
  }
  return {
    ready(){ready=true;play()},
    music(name){
      if(track===name)return
      if(bgm){bgm.destroy();bgm=null}
      track=name
      if(name)play();else pause()
    },
    hide(){hidden=true;pause()},
    show(){hidden=false;play()},
    effect(name){
      if(!ready||hidden||!wx.createInnerAudioContext||!['hit','win','tap','buy'].includes(name))return
      if(!effects[name]){
        const audio=effects[name]=wx.createInnerAudioContext()
        audio.src='sound/'+name+'.wav';audio.volume=.46
      }
      effects[name].stop();effects[name].play()
    }
  }
}
