<script>
    import Thread from './lib/Thread.svelte';
    let threadData = {_id: 11111111, content: 'hey'};
    fetch('http://localhost:2022/thread/read/012345678901234567890123')
        .then((res) => res.json())
        .then((data) => {
            threadData = data;
            console.log(data);
        });

    import Input from './lib/Input.svelte';
</script>

<main>
    <Thread {threadData} />
    <Input />
</main>

<style>
</style>
