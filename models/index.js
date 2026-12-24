// Schemas for the seven Compass collections. No automatic collection or index writes.
const mongoose = require('mongoose');
const {Schema} = mongoose;
const options = {autoCreate:false,autoIndex:false,id:false};
function model(name,fields,collection) {
  return mongoose.model(name,new Schema(fields,options),collection);
}
const text = (maxlength,minlength=1)=>({type:String,required:true,trim:true,minlength,maxlength});
const ref = (name,required=true)=>({type:Schema.Types.ObjectId,ref:name,required});
const money = {type:Number,min:0,required:true};
const date = {type:Date,default:Date.now,required:true};
const line = {productId:ref('Product'),size:text(3),color:text(30),
  quantity:{type:Number,required:true,min:1,validate:Number.isInteger}};
const embedded = fields=>new Schema(fields,{_id:false});
const Product = model('Product',{
  id:{type:Number,required:true,unique:true,min:0,validate:Number.isInteger},
  name:text(120),image:text(255),price:money,was:money,category:text(50),color:text(30),
  sizes:{type:[String],validate:a=>a.length>0 && a.length<=5},
  new:{type:Boolean,default:false},stock:{type:Number,min:0,required:true,validate:Number.isInteger}
},'products');
const Category=model('Category',{slug:{...text(50),unique:true},name:{...text(60),unique:true}},'categories');
const User=model('User',{name:text(80,2),email:{...text(120),lowercase:true,unique:true},
  city:{type:String,trim:true,maxlength:70},passwordHash:{type:String,select:false},createdAt:date},'users');
const Cart=model('Cart',{userId:{...ref('User'),unique:true},revision:String,items:[embedded(line)],updatedAt:date},'carts');
const Wishlist=model('Wishlist',{userId:{...ref('User'),unique:true},revision:String,productIds:[ref('Product')]},'wishlists');
const Order=model('Order',{userId:ref('User'),items:{type:[embedded({...line,unitPrice:money,name:String,catalogId:Number})],validate:a=>a.length>0},
  delivery:{fullName:String,email:String,address:String,city:String},subtotal:money,shipping:money,total:money,status:{type:String,required:true,enum:['pending','processing','shipped','delivered']},createdAt:date},'orders');
const Contact=model('Contact',{userId:ref('User',false),name:text(80,2),email:text(120),subject:text(100),
  message:text(1000,10),createdAt:date},'contacts');
module.exports={Product,Category,User,Cart,Wishlist,Order,Contact};
