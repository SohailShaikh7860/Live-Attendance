import mongoose, {Schema} from "mongoose";

const classSchema = new Schema({
    className: {
        type: String,
        required: true
    },
    teacherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    studentIds: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }]
}, {
    timestamps: true
});

const Class = mongoose.model('Class', classSchema);

export default Class;