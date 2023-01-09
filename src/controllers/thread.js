import Thread from '../models/thread.js';

async function writeThread(threadData) {
    const thread = new Thread(threadData);
    await thread.save();
    return;
}

async function readThread(threadId) {
    const threadData = await Thread.findById(threadId);
    return threadData;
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
            res.send({_id: 123, content: '그런 쓰레드는 존재하지 않는다!'});
        } else {
            const parentThread = await readParentThread(mainThread.parentId);

            const childThreads = await readChildThreads(mainThread.childIdList);

            res.send({
                main: mainThread,
                parent: parentThread,
                children: childThreads,
            });
        }
    },
    writeNewThread: async (req, res) => {
        const threadData = req.body;

        console.log('[Thread]');
        console.log(threadData);
        console.log('--------');

        await writeThread(threadData);

        res.end();
    }
};
