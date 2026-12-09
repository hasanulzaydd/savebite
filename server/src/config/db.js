import mongoose from 'mongoose'

export async function connectDB(uri) {
  await mongoose.connect(uri)
  const hello = await mongoose.connection.db.admin().command({ hello: 1 })
  if (!hello.setName && hello.msg !== 'isdbgrid') {
    await mongoose.disconnect()
    throw new Error(
      'This MongoDB server is standalone and does not support transactions. Run `npm run setup` in server/ to start the local replica set, or use MongoDB Atlas.',
    )
  }
  console.log(`MongoDB connected${hello.setName ? ` to replica set ${hello.setName}` : ' through mongos'}`)
}
