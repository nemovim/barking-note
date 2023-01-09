import mongoose from 'mongoose';

const threadSchema = new mongoose.Schema(
    {
        content: { type: String, required: true },
        parentId: { type: mongoose.Schema.Types.ObjectId, default: '012345678901234567890123' },
        childIdList: {
            type: [{ type: mongoose.Schema.Types.ObjectId }],
            default: [],
        },
    },
    {
        timestamps: true,
    }
);

export default mongoose.model('Thread', threadSchema);
