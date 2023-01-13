import Thread from '../models/thread.js';

async function writeThread(threadData) {
    const thread = new Thread(threadData);
    return await thread.save();
}

async function modifyParentThread(writtenData) {
    const parentThread = await Thread.findById(writtenData.parentId);
    parentThread.childIdList.push(writtenData._id);
    return await parentThread.save();
}

async function readThread(threadId) {
    try {
        const threadData = await Thread.findById(threadId);
        return threadData;
    } catch (err) {
        return err;
    }
}

async function readMainThread(mainId) {
    return await readThread(mainId);
}

async function readParentThread(parentId) {
    return await readThread(parentId);
}

async function readChildThreads(childIdList) {
    const threadDataList = [];
    for (let childId of childIdList) {
        threadDataList.push(await readThread(childId));
    }
    return threadDataList;
}

export default {
    readAllThreads: async (req, res) => {
        const threadId = req.params.id;

        const mainThread = await readMainThread(threadId);

        if (!mainThread) {
            // res.status(404).end();
            res.send({
                mainThread: {_id: 1, content: 'main1'},
                parentThread: {_id: 2, content: 'parent2'},
                childThreads: [{_id: 3, content: 'child3'}, {_id: 4, content: 'child4'}],
            });
        } else {
            const parentThread = await readParentThread(mainThread.parentId);

            const childThreads = await readChildThreads(mainThread.childIdList);

            res.send({
                mainThread: mainThread,
                parentThread: parentThread,
                childThreads: childThreads,
            });
        }
    },
    writeNewThread: async (req, res) => {
        const threadData = req.body;

        const writtenData = await writeThread(threadData);
        await modifyParentThread(writtenData);

        res.end();
    }
};
