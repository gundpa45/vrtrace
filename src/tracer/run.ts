import {z} from "zod"


export const runSchema=z.object({

    id:z.string(),
    startAt:z.number(),
    endAt:z.number(),
    status:z.enum(["sucess","error"]),
    totalCostUSD:z.string()
    

})

export type Run =z.infer<typeof runSchema>