import mongoose from "mongoose";

const memberSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Member name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    password : {
      type : String ,
      default : null ,
      select : false 
    } ,

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
    },

    address: {
      type: String,
      required: [true, "Address is required"],
      trim: true,
    },

    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
      required: [true, "Gender is required"],
    },


    joinDate: {
      type: Date,
      default: Date.now,
    },

    membership: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Membership",
      required: [true, "Membership plan is required"],
    },

    payment: {
      type: String,
      enum: ["Cash", "Online"],
      required: [true, "Payment method is required"],
    },

    totalFee: {
      type: Number,
      default: 0,
      min: [0, "Total fee cannot be negative"],
    },

    amountPaid: {
      type: Number,
      default: 0,
      min: [0, "Amount paid cannot be negative"],
    },

    paymentDueDate: {
      type: Date,
      default: Date.now,
    },

    paymentStatus: {
      type: String,
      enum: ["Paid", "Partially Paid", "Pending", "Overdue"],
      default: "Pending",
    },

    image: {
      type: String,
      default: "",
    },

    membershipExpiryDate: {
      type: Date,
    },

    status: {
      type: String,
      enum: ["Active", "Expired"],
      default: "Active",
    },
  },
  {
    timestamps: true,
  }
);

const Member = mongoose.model("Member", memberSchema);

export default Member;