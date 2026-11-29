export const skins = [
  {id:"knight",name:"Ледяной рыцарь",art:"knight",price:0},
  {id:"classic",name:"Кико",art:"monkey",price:0},
  {id:"mint",name:"Мятный ниндзя",art:"ninja",price:25,cents:99},
  {id:"violet",name:"Аметист",art:"knight",filter:"hue-rotate(130deg)",price:50,cents:149},
  {id:"gold",name:"Золотой кикер",art:"monkey",filter:"sepia(.9) saturate(2)",price:75,cents:199}
];
export const maps = [
  {id:"frost",name:"Ледяной перевал",art:"frost",price:0},
  {id:"forest",name:"Хвойный лес",art:"forest",price:35,cents:99},
  {id:"canyon",name:"Закатный каньон",art:"canyon",price:50,cents:149}
];
export const catalog = [...skins,...maps];
export const freeItems = catalog.filter(item=>item.price===0).map(item=>item.id);
export const artUrl = item => "/art/"+item.art+".svg";
