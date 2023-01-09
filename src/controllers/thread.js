import Thread from '../models/thread.js';

async function loadThread(threadId) {
    const threadData = await Thread.findById(threadId);
    return threadData;
}

async function loadMainThread(mainId) {
    return await loadThread(mainId);
}

async function loadParentThread(parentId) {
    return await loadThread(parentId);
}

async function loadChildThreads(childIdList) {
    const threadDataList = [];
    for (let childId of childIdList) {
        threadDataList.push(await loadThread(childId));
    }
    return threadDataList;
}

export default {
    loadAllThreads: async (req, res) => {
        const threadId = req.params.id;

        const mainThread = await loadMainThread(threadId);

        if (!mainThread) {
            // res.status(404).end();
            res.send('그런 쓰레드는 존재하지 않는다!');
        } else {
            const parentThread = await loadParentThread(mainThread.parentId);

            const childThreads = await loadChildThreads(mainThread.childIdList);

            res.send({
                main: mainThread,
                parent: parentThread,
                children: childThreads,
            });
        }
    },
};
