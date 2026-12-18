import mongoose from "mongoose";

const memberSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true, // ✅ keep ONLY this (no separate index)
      trim: true
    },

    displayName: {
      type: String,
      trim: true,
      default: ""
    },

    gender: {
      type: String,
      enum: ["male", "female"],
      required: true
    },

    phone: {
      type: String,
      trim: true,
      default: "",
      index: true
    },

    address: {
      type: String,
      trim: true,
      default: ""
    },

    role: {
      type: String // pastor, elder, deacon, treasurer, secretary, youth leader, worship leader, member
    },

    ministry: {
      type: String, // worship, youth, sunday school, prayer, outreach, hospitality
      trim: true,
      default: ""
    },

    status: {
      type: String,
      enum: ["active", "inactive", "transferred", "deceased", "archived"],
      default: "active",
      index: true
    },

    membershipDate: {
      type: String, // YYYY-MM-DD
      default: ""
    },

    adminNotes: {
      type: String,
      default: ""
    },

    isChild: {
      type: Boolean,
      default: false
    },

    isPastor: {
      type: Boolean,
      default: false
    },

    isDeleted: {
      type: Boolean,
      default: false,
      index: true
    },

    /* 🏠 Attendance / operational status — kept synced with status */
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },

    /* 👨‍👩‍👧 Family group label (free text, e.g. "Kumar Family") */
    familyName: {
      type: String,
      trim: true,
      index: true
    },

    dob: {
      type: String // YYYY-MM-DD
    },

    birthYear: { type: Number, min: 1900, max: 2100, default: null },

    birthday: {
      type: String, // MM-DD
      index: true
    },

    /**
     * 💍 Marriage Fields
     */
    isMarried: {
      type: Boolean,
      default: false
    },

    spouseName: {
      type: String,
      trim: true,
      default: ""
    },

    spouseGender: {
      type: String,
      enum: ["male", "female", null],
      default: null,
      set: (v) => (v === "" || !v ? null : v)
    },

    spouseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Member",
      default: null,
      set: (v) => (v === "" || !v ? null : v)
    },

    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Member",
      default: null,
      set: (v) => (v === "" || !v ? null : v)
    },

    weddingDate: {
      type: String // YYYY-MM-DD
    },

    wedding: {
      type: String, // MM-DD
      index: true
    },

    /* Private S3 reference, legacy Telegram file ID or compressed data URL. */
    photo: {
      type: String
    },

    photoForGreetings: { type: Boolean, default: true },

    customData: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

/* 🚀 PERFORMANCE: Compound indexes */
memberSchema.index({ isDeleted: 1, isActive: 1, birthday: 1 });
memberSchema.index({ isDeleted: 1, isActive: 1, wedding: 1 });
memberSchema.index({ familyName: 1, name: 1 });
memberSchema.index({ status: 1, isDeleted: 1 });

/**
 * 🔒 VALIDATION LOGIC
 */
memberSchema.pre("save", function () {
  // Sync isActive with lifecycle status
  if (this.status) {
    if (this.status === "active") {
      this.isActive = true;
      this.isDeleted = false;
    } else {
      this.isActive = false;
      if (this.status === "archived") {
        this.isDeleted = true;
      }
    }
  }

  // Auto-sync birthday from dob
  if (typeof this.dob === "string" && this.dob.length >= 5) {
    this.birthday = this.dob.substring(5);
  } else if (!this.dob && (!this.birthday || this.birthday.length < 4)) {
    this.birthday = "";
  }

  if (this.isMarried) {
    if (typeof this.wedding === "string" && this.wedding.length === 10) {
      if (!this.weddingDate) this.weddingDate = this.wedding;
      this.wedding = this.wedding.substring(5);
    }
    if (typeof this.weddingDate === "string" && this.weddingDate.length >= 5) {
      this.wedding = this.weddingDate.substring(5);
    }

    // spouse required
    if (!this.spouseName || !this.spouseName.trim()) {
      throw new Error("Spouse name required for married members");
    }

    // gender pairing check
    if (this.gender && this.spouseGender && this.gender === this.spouseGender) {
      throw new Error("Invalid marriage: same gender pairing not allowed");
    }
  } else {
    this.spouseName = "";
    this.spouseGender = null;
    this.spouseId = null;
    this.weddingDate = "";
    this.wedding = "";
  }
  // Auto-sync isPastor and role (unify role designation with pastoral flag)
  if (this.role !== undefined) {
    if (/pastor/i.test(this.role || "")) {
      this.isPastor = true;
    } else if (this.role && !/pastor/i.test(this.role)) {
      this.isPastor = false;
    }
  } else if (this.isPastor && !this.role) {
    this.role = "Pastor";
  }
});

memberSchema.pre("findOneAndUpdate", function () {
  const update = this.getUpdate();
  if (update) {
    const status = update.status || update.$set?.status;
    if (status) {
      if (status === "active") {
        this.set({ isActive: true, isDeleted: false });
      } else {
        this.set({ isActive: false });
        if (status === "archived") {
          this.set({ isDeleted: true });
        }
      }
    }
    const role = update.role || update.$set?.role;
    if (role !== undefined) {
      if (/pastor/i.test(role || "")) {
        this.set({ isPastor: true });
      } else if (role && !/pastor/i.test(role)) {
        this.set({ isPastor: false });
      }
    }
  }
});

const Member = mongoose.models.Member || mongoose.model("Member", memberSchema);

export default Member;