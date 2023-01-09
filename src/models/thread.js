import mongoose from 'mongoose';

const threadSchema = new mongoose.Schema(
    {
        content: { type: String, required: true },
        parentId: { type: mongoose.Schema.Types.ObjectId, default: '0123456789012345678901234' },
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
